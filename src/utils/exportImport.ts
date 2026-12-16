import { DropSetEntry, RoutineConfig, Exercise } from '../types';
import { getMasterExercises, saveRoutineConfig } from './storage';
import {
    groupExercisesIntoBlocks,
    formatTargetSummary,
    formatDropsChain,
    hasRecordedDrops,
    normalizeDropSets,
    resolveRoutineGroup,
    groupRoutinesBySet,
    formatGroupsSlug
} from './routineBlocks';
import { DEFAULT_ROUTINE } from '../constants';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface ProcessFileOptions {
    allowPlainTextShareFallback?: boolean;
}

async function processFile(
    fileName: string,
    blob: Blob,
    action: 'share' | 'download',
    options?: ProcessFileOptions
) {
    if (action === 'share') {
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
                const candidates: File[] = [
                    new File([blob], fileName, { type: blob.type })
                ];

                if (options?.allowPlainTextShareFallback) {
                    const cleanMime = blob.type.split(';')[0].trim();
                    if (cleanMime && cleanMime !== blob.type) {
                        candidates.push(new File([blob], fileName, { type: cleanMime }));
                    }
                    candidates.push(new File([blob], fileName, { type: 'text/plain' }));
                    if (!fileName.toLowerCase().endsWith('.txt')) {
                        candidates.push(new File([blob], `${fileName}.txt`, { type: 'text/plain' }));
                    }
                }

                for (const candidate of candidates) {
                    if (navigator.canShare({ files: [candidate] })) {
                        await navigator.share({
                            title: fileName,
                            files: [candidate]
                        });
                        return;
                    }
                }
            }
        } catch (error: any) {
            console.log('Share failed or was cancelled:', error);
            if (error?.name === 'AbortError') return; // User explicitly cancelled
        }
    }
    
    // Fallback to download or if action === 'download'
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function escapeCSV(val: string | undefined | null): string {
    if (!val) return '""';
    return `"${String(val).replace(/"/g, '""')}"`;
}

function parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"') {
                if (i + 1 < line.length && line[i + 1] === '"') {
                    current += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                current += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;
            } else if (ch === ',') {
                result.push(current);
                current = '';
            } else {
                current += ch;
            }
        }
    }
    result.push(current);
    return result;
}

function parseDropsChain(raw: string | undefined): DropSetEntry[] {
    if (!raw || !raw.trim()) return [];
    const segments = raw.split(/\s*(?:->|→)\s*/).map(s => s.trim()).filter(Boolean);
    const drops: DropSetEntry[] = [];
    for (const seg of segments) {
        const bothMatch = seg.match(/^([\d.,]+)\s*[x×]\s*([\d.,]+)\s*kg$/i);
        if (bothMatch) {
            drops.push({ reps: bothMatch[1], weight: bothMatch[2] });
            continue;
        }
        const weightOnly = seg.match(/^([\d.,]+)\s*kg$/i);
        if (weightOnly) {
            drops.push({ weight: weightOnly[1], reps: '' });
            continue;
        }
        const repsOnly = seg.match(/^([\d.,]+)\s*reps?$/i);
        if (repsOnly) {
            drops.push({ reps: repsOnly[1], weight: '' });
        }
    }
    return drops;
}

function findExerciseContext(exId: string, routineId: string | undefined, currentRoutine: RoutineConfig): {
    exName: string;
    biserieName: string;
    targetSummary: string;
} {
    let matchedEx: Exercise | undefined;
    let biserieName = '';

    if (routineId && currentRoutine[routineId]) {
        const r = currentRoutine[routineId];
        matchedEx = r.exercises?.find(e => e.id === exId);
        if (matchedEx?.supersetId && r.supersets?.[matchedEx.supersetId]) {
            biserieName = r.supersets[matchedEx.supersetId].name || 'Superserie';
        }
    }

    if (!matchedEx) {
        for (const r of Object.values(currentRoutine)) {
            const found = r.exercises?.find(e => e.id === exId);
            if (found) {
                matchedEx = found;
                if (found.supersetId && r.supersets?.[found.supersetId]) {
                    biserieName = r.supersets[found.supersetId].name || 'Superserie';
                }
                break;
            }
        }
    }

    if (!matchedEx) {
        for (const r of Object.values(DEFAULT_ROUTINE)) {
            const found = r.exercises?.find(e => e.id === exId);
            if (found) {
                matchedEx = found;
                break;
            }
        }
    }

    return {
        exName: matchedEx ? matchedEx.name : exId,
        biserieName,
        targetSummary: matchedEx ? (formatTargetSummary(matchedEx) || '') : ''
    };
}

function sortExKeysByRoutine(exKeys: string[], routineId: string | undefined, currentRoutine: RoutineConfig): string[] {
    if (!routineId || !currentRoutine[routineId]?.exercises) return exKeys;
    const order = currentRoutine[routineId].exercises.map(e => e.id);
    return [...exKeys].sort((a, b) => {
        const idxA = order.indexOf(a);
        const idxB = order.indexOf(b);
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
    });
}

export function exportRoutinesPDF(
    currentRoutine: RoutineConfig,
    action: 'share' | 'download' = 'share',
    scope: 'active' | 'archived' = 'active',
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const routinesToExport = Object.values(currentRoutine).filter(r => {
        const matchesScope = scope === 'archived' ? Boolean(r.archived) : !r.archived;
        if (!matchesScope) return false;
        if (hasGroupFilter && selectedGroupKeys) {
            return selectedGroupKeys.includes(resolveRoutineGroup(r).key);
        }
        return true;
    });

    if (routinesToExport.length === 0) {
        alert(
            hasGroupFilter
                ? 'No hay rutinas en los Sets seleccionados para exportar.'
                : scope === 'archived'
                    ? 'No tenés rutinas archivadas para exportar.'
                    : 'No tenés rutinas activas para exportar.'
        );
        return;
    }

    const sections = groupRoutinesBySet(routinesToExport);
    const groupLabels = sections.map(s => s.label);
    const groupLabelsText = groupLabels.join(', ');
    const showGroupHeaders = sections.length > 1;

    const doc = new jsPDF();
    
    doc.setFontSize(18);
    const baseTitle = scope === 'archived'
        ? (hasGroupFilter ? `Plantillas Archivadas - ${groupLabelsText}` : "Rutinas Archivadas (Plantillas)")
        : (hasGroupFilter ? `Plantillas de Rutinas - ${groupLabelsText}` : "Mis Rutinas Activas (Plantillas)");
    doc.text(baseTitle, 14, 22);
    
    let currentY = 32;

    sections.forEach(section => {
        if (showGroupHeaders) {
            if (currentY > 245) {
                doc.addPage();
                currentY = 20;
            }
            doc.setFillColor(232, 244, 240);
            doc.rect(14, currentY - 5, 182, 8, 'F');
            doc.setFontSize(11);
            doc.setTextColor(20, 83, 45);
            doc.text(`${section.label.toUpperCase()} (${section.routines.length})`, 17, currentY + 0.5);
            doc.setTextColor(0, 0, 0);
            currentY += 10;
        }

        section.routines.forEach(routine => {
            if (currentY > 255) {
                doc.addPage();
                currentY = 20;
            }
            
            doc.setFontSize(14);
            doc.text(routine.title, 14, currentY);

            const activeExs = (routine.exercises || []).filter(ex => ex.isActive !== false);
            const blocks = groupExercisesIntoBlocks(activeExs, routine.supersets);
            const tableData: any[] = [];

        blocks.forEach(block => {
            if (block.type === 'superset') {
                const { superset, exercises } = block;
                const effectiveRounds = exercises.length > 0
                    ? Math.max(...exercises.map(e => Math.max(1, e.sets || 1)))
                    : Math.max(1, superset.rounds || 1);
                const roundsLabel = `Hasta ${effectiveRounds} ${effectiveRounds === 1 ? 'ronda' : 'rondas'}`;
                const headerText = `${superset.name || 'Superserie'} — ${roundsLabel}${superset.notes ? ` | ${superset.notes}` : ''}`;

                tableData.push([
                    {
                        content: headerText,
                        colSpan: 5,
                        styles: { fillColor: [230, 245, 238], textColor: [20, 83, 45], fontStyle: 'bold' }
                    }
                ]);

                exercises.forEach(ex => {
                    const exDrops = normalizeDropSets(ex.dropSets, Math.max(1, ex.sets || 1));
                    const dropLabel = exDrops.length > 0 ? exDrops.map(n => `R${n}`).join(', ') : '-';
                    tableData.push([
                        `  • ${ex.name}`,
                        ex.sets.toString(),
                        dropLabel,
                        formatTargetSummary(ex) || '-',
                        ex.notes || '-'
                    ]);
                    if ((ex.warmupSets && ex.warmupSets > 0) || ex.warmupNotes?.trim()) {
                        const wPrefix = ex.warmupSets && ex.warmupSets > 0
                            ? `Precalentamiento (${ex.warmupSets} ${ex.warmupSets === 1 ? 'serie' : 'series'})`
                            : 'Precalentamiento';
                        const wText = ex.warmupNotes?.trim() ? `${wPrefix}: ${ex.warmupNotes.trim()}` : wPrefix;
                        tableData.push([
                            {
                                content: `    ${wText}`,
                                colSpan: 5,
                                styles: { fillColor: [236, 247, 255], textColor: [3, 105, 161], fontStyle: 'italic', fontSize: 8.5 }
                            }
                        ]);
                    }
                });
            } else {
                const ex = block.exercise;
                const exDrops = normalizeDropSets(ex.dropSets, Math.max(1, ex.sets || 1));
                const dropLabel = exDrops.length > 0 ? exDrops.map(n => `S${n}`).join(', ') : '-';
                tableData.push([
                    ex.name,
                    ex.sets.toString(),
                    dropLabel,
                    formatTargetSummary(ex) || '-',
                    ex.notes || '-'
                ]);
                if ((ex.warmupSets && ex.warmupSets > 0) || ex.warmupNotes?.trim()) {
                    const wPrefix = ex.warmupSets && ex.warmupSets > 0
                        ? `Precalentamiento (${ex.warmupSets} ${ex.warmupSets === 1 ? 'serie' : 'series'})`
                        : 'Precalentamiento';
                    const wText = ex.warmupNotes?.trim() ? `${wPrefix}: ${ex.warmupNotes.trim()}` : wPrefix;
                    tableData.push([
                        {
                            content: `  ${wText}`,
                            colSpan: 5,
                            styles: { fillColor: [236, 247, 255], textColor: [3, 105, 161], fontStyle: 'italic', fontSize: 8.5 }
                        }
                    ]);
                }
            }
        });

        if (tableData.length === 0) {
            tableData.push(['Sin ejercicios activos', '-', '-', '-', '-']);
        }

        autoTable(doc, {
            startY: currentY + 4,
            head: [['Ejercicio', 'Series / Rondas', 'Drop Set', 'Objetivo Próx. Vez', 'Notas']],
            body: tableData,
            theme: 'grid',
            styles: { fontSize: 9 },
            headStyles: { fillColor: [40, 40, 40] },
            columnStyles: {
                0: { cellWidth: 48 },
                1: { cellWidth: 24, halign: 'center' },
                2: { cellWidth: 22, halign: 'center' },
                3: { cellWidth: 32 },
                4: { cellWidth: 'auto' }
            }
        });
        
            currentY = (doc as any).lastAutoTable.finalY + 15;
        });
    });

    const todayIso = new Date().toISOString().split('T')[0];
    const slug = hasGroupFilter ? formatGroupsSlug(groupLabels) : '';
    const fileName = scope === 'archived'
        ? (slug ? `plantillas_archivadas_${slug}_${todayIso}.pdf` : `plantillas_archivadas_${todayIso}.pdf`)
        : (slug ? `plantillas_${slug}_${todayIso}.pdf` : `plantillas_rutinas_${todayIso}.pdf`);
    const blob = doc.output('blob');
    processFile(fileName, blob, action);
}

export function exportArchivedRoutinesPDF(
    currentRoutine: RoutineConfig,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    exportRoutinesPDF(currentRoutine, action, 'archived', selectedGroupKeys);
}

export function exportPDF(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    onlyArchived = false,
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const shouldFilterRoutines = onlyArchived || hasGroupFilter;
    const matchedRoutines = shouldFilterRoutines
        ? Object.values(currentRoutine).filter(r => {
              const matchesArchive = onlyArchived ? Boolean(r.archived) : !r.archived;
              if (!matchesArchive) return false;
              if (hasGroupFilter && selectedGroupKeys) {
                  return selectedGroupKeys.includes(resolveRoutineGroup(r).key);
              }
              return true;
          })
        : null;
    const allowedRoutineIds = matchedRoutines ? new Set(matchedRoutines.map(r => r.id)) : null;

    if (shouldFilterRoutines && allowedRoutineIds && allowedRoutineIds.size === 0) {
        alert(
            hasGroupFilter
                ? "No hay rutinas en los Sets seleccionados para exportar."
                : "No tenés rutinas archivadas para exportar."
        );
        return;
    }

    const groupLabels = matchedRoutines && hasGroupFilter
        ? groupRoutinesBySet(matchedRoutines).map(s => s.label)
        : [];

    const doc = new jsPDF();
    
    doc.setFontSize(18);
    const reportTitle = onlyArchived
        ? (groupLabels.length > 0 ? `Registros Archivadas - ${groupLabels.join(', ')}` : "Registros de Rutinas Archivadas")
        : (groupLabels.length > 0 ? `Reporte de Entrenamientos - ${groupLabels.join(', ')}` : "Reporte de Entrenamientos");
    doc.text(reportTitle, 14, 22);
    
    if (startStr && endStr) {
        doc.setFontSize(12);
        doc.text(`Desde: ${startStr} - Hasta: ${endStr}`, 14, 30);
    } else if (startStr) {
        doc.setFontSize(12);
        doc.text(`Desde: ${startStr}`, 14, 30);
    }
    
    let keys = Object.keys(localStorage)
        .filter(k => k.startsWith('gym_log_'))
        .sort((a, b) => b.localeCompare(a));

    const tableData: any[] = [];
    let hasData = false;

    keys.forEach(key => {
        const dateStr = key.replace('gym_log_', '');

        if (startStr && dateStr < startStr) return;
        if (endStr && dateStr > endStr) return;

        const data = JSON.parse(localStorage.getItem(key) || '{}');
        if (allowedRoutineIds && (!data.routineId || !allowedRoutineIds.has(data.routineId))) return;

        const rawExKeys = Object.keys(data).filter(k => !['_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate', 'routineId'].includes(k));
        
        if (rawExKeys.length === 0 && !data._day_note_) return;
        hasData = true;

        let routineName = "Libre";
        if (data.routineId && currentRoutine[data.routineId]) {
            routineName = currentRoutine[data.routineId].title;
        }

        // Fila del Día
        tableData.push([
            { 
                content: (() => {
                    let metricsText = "";
                    if (data.duration) metricsText += ` | ${data.duration}`;
                    if (data.calories) metricsText += ` | ${data.calories} kcal`;
                    if (data.avgHeartRate || data.maxHeartRate) {
                        metricsText += ` | ${data.avgHeartRate || '-'}-${data.maxHeartRate || '-'} lpm`;
                    }
                    return `Fecha: ${dateStr} - Rutina: ${routineName}${metricsText}`;
                })(), 
                colSpan: 6, 
                styles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' } 
            }
        ]);

        // Fila de Comentario del Día
        if (data._day_note_) {
            tableData.push([
                { 
                    content: `Comentario del día: ${data._day_note_}`, 
                    colSpan: 6, 
                    styles: { fillColor: [240, 248, 255], textColor: [80, 80, 80], fontStyle: 'italic' } 
                }
            ]);
        }

        const exKeys = sortExKeysByRoutine(rawExKeys, data.routineId, currentRoutine);

        exKeys.forEach(exId => {
            const sets = data[exId];
            if (!sets || typeof sets !== 'object') return;
            const { exName, biserieName, targetSummary } = findExerciseContext(exId, data.routineId, currentRoutine);

            const warmupsObj = sets.warmups && typeof sets.warmups === 'object' ? sets.warmups : null;
            const warmupKeys = warmupsObj
                ? Object.keys(warmupsObj)
                    .filter(wKey => {
                        const w = warmupsObj[wKey];
                        return w && (w.reps || w.weight || w.time || w.done);
                    })
                    .sort((a, b) => Number(a) - Number(b))
                : [];

            const setKeys = Object.keys(sets)
                .filter(
                    k =>
                        k !== 'note' &&
                        k !== 'done' &&
                        k !== 'warmups' &&
                        sets[k] &&
                        (sets[k].reps || sets[k].weight || sets[k].time || sets[k].done || hasRecordedDrops(sets[k].drops))
                )
                .sort((a, b) => Number(a) - Number(b));

            if (warmupKeys.length === 0 && setKeys.length === 0 && !sets.note) return;

            const prefix = biserieName ? `[${biserieName}] ` : '';
            const targetSuffix = targetSummary ? ` | Obj: ${targetSummary}` : '';

            // Fila del Ejercicio
            tableData.push([
                { 
                    content: `Ejercicio: ${prefix}${exName}${targetSuffix}`, 
                    colSpan: 6, 
                    styles: { fillColor: [220, 230, 240], fontStyle: 'bold', textColor: [40, 40, 40] } 
                }
            ]);

            // Fila de Nota del Ejercicio
            if (sets.note) {
                tableData.push([
                    { 
                        content: `Nota: ${sets.note}`, 
                        colSpan: 6, 
                        styles: { fillColor: [250, 250, 250], textColor: [100, 100, 100], fontStyle: 'italic' } 
                    }
                ]);
            }

            // Filas de Precalentamiento (separadas de las series efectivas)
            warmupKeys.forEach(wIdx => {
                const w = warmupsObj[wIdx];
                const warmupStyle = { fillColor: [240, 249, 255] as [number, number, number], textColor: [3, 105, 161] as [number, number, number] };
                tableData.push([
                    { content: `Precal. ${wIdx}`, styles: { ...warmupStyle, fontStyle: 'italic' } },
                    { content: w.reps ? `${w.reps}` : '-', styles: warmupStyle },
                    { content: w.weight ? `${w.weight} kg` : '-', styles: warmupStyle },
                    { content: w.time ? `${w.time} s` : '-', styles: warmupStyle },
                    { content: '-', styles: warmupStyle },
                    { content: w.done ? 'Sí' : '-', styles: warmupStyle }
                ]);
            });

            // Filas de las Series Efectivas
            setKeys.forEach(setIdx => {
                const s = sets[setIdx];
                const dropChain = formatDropsChain(s.drops, ' -> ');
                tableData.push([
                    biserieName ? `Ronda ${setIdx}` : `Serie ${setIdx}`,
                    s.reps ? `${s.reps}` : '-',
                    s.weight ? `${s.weight} kg` : '-',
                    s.time ? `${s.time} s` : '-',
                    dropChain || '-',
                    s.done ? 'Sí' : '-'
                ]);
            });
        });
    });

    if (!hasData) {
        alert(
            hasGroupFilter
                ? "No hay registros para los Sets seleccionados en este rango."
                : onlyArchived
                    ? "No hay registros de rutinas archivadas en este rango."
                    : "No hay datos guardados para exportar en este rango."
        );
        return;
    }

    autoTable(doc, {
        startY: 35,
        head: [['Serie / Ronda', 'Reps', 'Peso', 'Tiempo', 'Drop Set', 'Hecho']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [60, 60, 60] },
        styles: { fontSize: 9.5 }
    });

    const todayIso = new Date().toISOString().split('T')[0];
    const slug = groupLabels.length > 0 ? formatGroupsSlug(groupLabels) : '';
    const fileName = onlyArchived
        ? (slug ? `gym_archivadas_${slug}_${todayIso}.pdf` : `gym_archivadas_registros_${todayIso}.pdf`)
        : (slug ? `gym_export_${slug}_${todayIso}.pdf` : `gym_export_${todayIso}.pdf`);
    const blob = doc.output('blob');
    processFile(fileName, blob, action);
}

export function exportArchivedPDF(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    exportPDF(currentRoutine, startStr, endStr, action, true, selectedGroupKeys);
}

export function exportCSV(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    onlyArchived = false,
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const shouldFilterRoutines = onlyArchived || hasGroupFilter;
    const matchedRoutines = shouldFilterRoutines
        ? Object.values(currentRoutine).filter(r => {
              const matchesArchive = onlyArchived ? Boolean(r.archived) : !r.archived;
              if (!matchesArchive) return false;
              if (hasGroupFilter && selectedGroupKeys) {
                  return selectedGroupKeys.includes(resolveRoutineGroup(r).key);
              }
              return true;
          })
        : null;
    const allowedRoutineIds = matchedRoutines ? new Set(matchedRoutines.map(r => r.id)) : null;

    if (shouldFilterRoutines && allowedRoutineIds && allowedRoutineIds.size === 0) {
        alert(
            hasGroupFilter
                ? "No hay rutinas en los Sets seleccionados para exportar."
                : "No tenés rutinas archivadas para exportar."
        );
        return;
    }

    const groupLabels = matchedRoutines && hasGroupFilter
        ? groupRoutinesBySet(matchedRoutines).map(s => s.label)
        : [];

    let csvRows: string[] = [];
    const header = "Fecha,Superserie,Ejercicio,Serie,Repeticiones,Peso (kg),Tiempo (s),Drop Set,Objetivo,Notas,Nota General,Calorías,Duración,FC Promedio,FC Máxima";

    let keys = Object.keys(localStorage)
        .filter(k => k.startsWith('gym_log_'))
        .sort((a, b) => b.localeCompare(a));

    keys.forEach(key => {
        const dateStr = key.replace('gym_log_', '');

        if (startStr && dateStr < startStr) return;
        if (endStr && dateStr > endStr) return;

        const data = JSON.parse(localStorage.getItem(key) || '{}');
        if (allowedRoutineIds && (!data.routineId || !allowedRoutineIds.has(data.routineId))) return;

        const dayNoteRaw = data._day_note_ || '';
        const calories = data.calories || '';
        const duration = data.duration || '';
        const avgHeartRate = data.avgHeartRate || '';
        const maxHeartRate = data.maxHeartRate || '';

        let isFirstRowOfDay = true;

        const rawExKeys = Object.keys(data).filter(exId => 
            !['_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate', 'routineId'].includes(exId)
        );
        const exKeys = sortExKeysByRoutine(rawExKeys, data.routineId, currentRoutine);

        exKeys.forEach(exId => {
            const sets = data[exId];
            if (!sets || typeof sets !== 'object') return;
            const { exName, biserieName, targetSummary } = findExerciseContext(exId, data.routineId, currentRoutine);

            let isFirstRowOfExercise = true;

            // Emitir series de precalentamiento antes de las efectivas (Serie = P1, P2...)
            if (sets.warmups && typeof sets.warmups === 'object') {
                Object.keys(sets.warmups)
                    .sort((a, b) => Number(a) - Number(b))
                    .forEach(wIdx => {
                        const w = sets.warmups[wIdx];
                        if (w && (w.reps || w.weight || w.time || w.done)) {
                            const outDayNote = isFirstRowOfDay ? dayNoteRaw : '';
                            const outExNote = isFirstRowOfExercise ? (sets.note || '') : '';
                            const outCal = isFirstRowOfDay ? calories : '';
                            const outDur = isFirstRowOfDay ? duration : '';
                            const outAvg = isFirstRowOfDay ? avgHeartRate : '';
                            const outMax = isFirstRowOfDay ? maxHeartRate : '';

                            csvRows.push([
                                dateStr,
                                escapeCSV(biserieName),
                                escapeCSV(exName),
                                `P${wIdx}`,
                                w.reps || 0,
                                w.weight || 0,
                                w.time || 0,
                                escapeCSV(''),
                                escapeCSV(targetSummary),
                                escapeCSV(outExNote),
                                escapeCSV(outDayNote),
                                escapeCSV(outCal),
                                escapeCSV(outDur),
                                escapeCSV(outAvg),
                                escapeCSV(outMax)
                            ].join(','));

                            isFirstRowOfDay = false;
                            isFirstRowOfExercise = false;
                        }
                    });
            }

            Object.keys(sets)
                .filter(setIdx => setIdx !== 'note' && setIdx !== 'done' && setIdx !== 'warmups')
                .sort((a, b) => Number(a) - Number(b))
                .forEach(setIdx => {
                    const s = sets[setIdx];
                    if (s && (s.reps || s.weight || s.time || s.done || hasRecordedDrops(s.drops))) {
                        const outDayNote = isFirstRowOfDay ? dayNoteRaw : '';
                        const outExNote = isFirstRowOfExercise ? (sets.note || '') : '';
                        const outCal = isFirstRowOfDay ? calories : '';
                        const outDur = isFirstRowOfDay ? duration : '';
                        const outAvg = isFirstRowOfDay ? avgHeartRate : '';
                        const outMax = isFirstRowOfDay ? maxHeartRate : '';
                        const dropChain = formatDropsChain(s.drops, ' -> ');

                        csvRows.push([
                            dateStr,
                            escapeCSV(biserieName),
                            escapeCSV(exName),
                            setIdx,
                            s.reps || 0,
                            s.weight || 0,
                            s.time || 0,
                            escapeCSV(dropChain),
                            escapeCSV(targetSummary),
                            escapeCSV(outExNote),
                            escapeCSV(outDayNote),
                            escapeCSV(outCal),
                            escapeCSV(outDur),
                            escapeCSV(outAvg),
                            escapeCSV(outMax)
                        ].join(','));
                        
                        isFirstRowOfDay = false;
                        isFirstRowOfExercise = false;
                    }
                });
        });
    });

    if (csvRows.length === 0) {
        alert(
            hasGroupFilter
                ? "No hay registros para los Sets seleccionados en este rango."
                : onlyArchived
                    ? "No hay registros de rutinas archivadas en este rango."
                    : "No hay datos guardados para exportar."
        );
        return;
    }

    let csvContent = header + "\n" + csvRows.join("\n");
    
    // En el CSV general sin filtro embebemos toda la configuración y maestro;
    // en exportaciones parciales (por Set o solo archivadas) los omitimos para no pisar rutinas al reimportar.
    if (!shouldFilterRoutines) {
        csvContent += "\n---ROUTINE_CONFIG---\n";
        csvContent += JSON.stringify(currentRoutine);
        
        csvContent += "\n---MASTER_EXERCISES---\n";
        csvContent += JSON.stringify(getMasterExercises());
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const slug = groupLabels.length > 0 ? formatGroupsSlug(groupLabels) : '';
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const fileName = onlyArchived
        ? (slug ? `gym_archivadas_${slug}_${todayIso}.csv` : `gym_archivadas_registros_${todayIso}.csv`)
        : (slug ? `gym_export_${slug}_${todayIso}.csv` : `gym_export_${todayIso}.csv`);
    processFile(fileName, blob, action, { allowPlainTextShareFallback: true });
}

export function exportArchivedCSV(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    exportCSV(currentRoutine, startStr, endStr, action, true, selectedGroupKeys);
}

export function exportJSON(currentRoutine: RoutineConfig, startStr?: string, endStr?: string, action: 'share' | 'download' = 'share') {
    const dataToExport: any = {
        version: "v13.1",
        routine: currentRoutine,
        master_exercises: getMasterExercises(),
        logs: {}
    };

    const keys = Object.keys(localStorage).filter(k => k.startsWith('gym_log_'));
    keys.forEach(key => {
        const dateStr = key.replace('gym_log_', '');
        
        if (startStr && dateStr < startStr) return;
        if (endStr && dateStr > endStr) return;

        dataToExport.logs[dateStr] = JSON.parse(localStorage.getItem(key) || '{}');
    });

    const jsonStr = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const fileName = `gym_export_${new Date().toISOString().split('T')[0]}.json`;
    processFile(fileName, blob, action);
}

export function importFile(file: File, currentRoutine: RoutineConfig, onComplete: (newConfig?: RoutineConfig) => void) {
    if (file.name.endsWith('.json') || (file.name.endsWith('.txt') && file.type.includes('json'))) {
        importJSON(file, currentRoutine, onComplete);
    } else if (file.name.endsWith('.csv')) {
        importCSV(file, currentRoutine, onComplete);
    } else {
        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target?.result as string;
            if (content && content.trim().startsWith('{')) {
                importJSON(file, currentRoutine, onComplete);
            } else {
                importCSV(file, currentRoutine, onComplete);
            }
        };
        reader.readAsText(file.slice(0, 10));
    }
}

function importJSON(file: File, currentRoutine: RoutineConfig, onComplete: (newConfig?: RoutineConfig) => void) {
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const text = e.target?.result as string;
            const parsed = JSON.parse(text);
            
            let logsCount = 0;
            if (parsed.logs) {
                Object.keys(parsed.logs).forEach(dateStr => {
                    localStorage.setItem(`gym_log_${dateStr}`, JSON.stringify(parsed.logs[dateStr]));
                    logsCount++;
                });
            }

            let newConfig: RoutineConfig | undefined;
            let importedMaster = false;
            
            if (parsed.routine) {
                newConfig = parsed.routine;
                saveRoutineConfig(newConfig!);
            }
            if (parsed.master_exercises) {
                localStorage.setItem('gym_master_exercises', JSON.stringify(parsed.master_exercises));
                importedMaster = true;
            }

            alert(`¡Importación JSON finalizada! Se restauraron ${logsCount} días de historial${newConfig ? ', rutinas' : ''}${importedMaster ? ' y el maestro de ejercicios' : ''}.`);
            onComplete(newConfig);
        } catch (err) {
            console.error(err);
            alert('Error al procesar el archivo JSON. Puede que esté corrupto o sea inválido.');
        }
    };
    reader.onerror = function() {
        alert('Error al leer el archivo JSON.');
    };
    reader.readAsText(file);
}

function importCSV(file: File, currentRoutine: RoutineConfig, onComplete: (newConfig?: RoutineConfig) => void) {
    const reader = new FileReader();
    reader.onload = function (e) {
        const text = e.target?.result as string;
        
        const parts = text.split("\n---ROUTINE_CONFIG---\n");
        const logsText = parts[0];
        
        let configText = null;
        let masterText = null;
        
        if (parts.length > 1) {
            const subParts = parts[1].split("\n---MASTER_EXERCISES---\n");
            configText = subParts[0];
            masterText = subParts.length > 1 ? subParts[1] : null;
        }

        const lines = logsText.split('\n');

        if (lines.length < 2) {
            alert('El archivo no parece ser un CSV válido o está vacío.');
            return;
        }

        let newConfig: RoutineConfig | undefined;
        if (configText) {
            try {
                newConfig = JSON.parse(configText.trim());
                saveRoutineConfig(newConfig!);
            } catch (err) {
                console.warn("No se pudo parsear la configuración de la rutina", err);
            }
        }

        let importedMasterMap: Record<string, any> = getMasterExercises();
        if (masterText) {
            try {
                const parsedMaster = JSON.parse(masterText.trim());
                localStorage.setItem('gym_master_exercises', JSON.stringify(parsedMaster));
                importedMasterMap = parsedMaster;
            } catch (err) {
                console.warn("No se pudo parsear el maestro de ejercicios", err);
            }
        }

        const headerLine = lines[0] || '';
        const hasDropSetFormat = headerLine.includes('Drop Set');
        const hasBiserieFormat = !hasDropSetFormat && (headerLine.includes('Superserie') || headerLine.includes('Biserie')) && headerLine.includes('Objetivo');

        const lookupConfig = newConfig || currentRoutine;
        let importedCount = 0;

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const matchArray = parseCSVLine(line);

            if (matchArray.length >= 5) {
                const dateStr = matchArray[0];
                const isModern = hasDropSetFormat || hasBiserieFormat;
                const exName = isModern ? matchArray[2] : matchArray[1];
                const rawSetToken = (isModern ? matchArray[3] : matchArray[2]).trim();
                const warmupMatch = rawSetToken.match(/^P(\d+)$/i);
                const isWarmupRow = Boolean(warmupMatch);
                const setIdx = warmupMatch ? parseInt(warmupMatch[1], 10) : parseInt(rawSetToken, 10);
                const reps = parseInt(isModern ? matchArray[4] : matchArray[3]);
                const weight = parseFloat(isModern ? matchArray[5] : matchArray[4]);
                const time = isModern
                    ? (matchArray.length >= 7 ? parseInt(matchArray[6]) : 0)
                    : (matchArray.length >= 6 ? parseInt(matchArray[5]) : 0);
                const dropsRaw = hasDropSetFormat && matchArray.length >= 8 ? matchArray[7] : '';
                const parsedDrops = parseDropsChain(dropsRaw);

                const note = hasDropSetFormat
                    ? (matchArray.length >= 10 ? matchArray[9] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 9 ? matchArray[8] : '')
                        : (matchArray.length >= 7 ? matchArray[6] : '');
                const dayNote = hasDropSetFormat
                    ? (matchArray.length >= 11 ? matchArray[10] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 10 ? matchArray[9] : '')
                        : (matchArray.length >= 8 ? matchArray[7] : '');
                const calories = hasDropSetFormat
                    ? (matchArray.length >= 12 ? matchArray[11] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 11 ? matchArray[10] : '')
                        : (matchArray.length >= 9 ? matchArray[8] : '');
                const duration = hasDropSetFormat
                    ? (matchArray.length >= 13 ? matchArray[12] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 12 ? matchArray[11] : '')
                        : (matchArray.length >= 10 ? matchArray[9] : '');
                const avgHeartRate = hasDropSetFormat
                    ? (matchArray.length >= 14 ? matchArray[13] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 13 ? matchArray[12] : '')
                        : (matchArray.length >= 11 ? matchArray[10] : '');
                const maxHeartRate = hasDropSetFormat
                    ? (matchArray.length >= 15 ? matchArray[14] : '')
                    : hasBiserieFormat
                        ? (matchArray.length >= 14 ? matchArray[13] : '')
                        : (matchArray.length >= 12 ? matchArray[11] : '');

                if (!dateStr || !exName || isNaN(setIdx)) continue;

                let exId: string | null = null;
                Object.values(lookupConfig).forEach(routine => {
                    const found = routine.exercises?.find(ex => ex.name === exName);
                    if (found) exId = found.id;
                });

                if (!exId && importedMasterMap) {
                    const foundMaster = Object.values(importedMasterMap).find((m: any) => m?.name === exName);
                    if (foundMaster) exId = (foundMaster as any).id;
                }

                if (!exId) {
                    Object.values(DEFAULT_ROUTINE).forEach(routine => {
                        const found = routine.exercises?.find(ex => ex.name === exName);
                        if (found) exId = found.id;
                    });
                }

                if (!exId) {
                    exId = exName.toLowerCase().replace(/[^a-z0-9]/g, '_');
                }

                const storageKey = `gym_log_${dateStr}`;
                const data = JSON.parse(localStorage.getItem(storageKey) || '{}');

                if (!data[exId]) data[exId] = {};

                if (dayNote && !data._day_note_) {
                    data._day_note_ = dayNote;
                }
                if (calories && !data.calories) data.calories = calories;
                if (duration && !data.duration) data.duration = duration;
                if (avgHeartRate && !data.avgHeartRate) data.avgHeartRate = avgHeartRate;
                if (maxHeartRate && !data.maxHeartRate) data.maxHeartRate = maxHeartRate;

                if (isWarmupRow) {
                    if (!data[exId].warmups || typeof data[exId].warmups !== 'object') {
                        data[exId].warmups = {};
                    }
                    const existingWarmup = data[exId].warmups[setIdx] || {};
                    if (!existingWarmup.reps && !existingWarmup.weight && !existingWarmup.time && !existingWarmup.done) {
                        data[exId].warmups[setIdx] = {
                            reps: reps || '',
                            weight: weight || '',
                            time: time || '',
                            done: (reps > 0 || weight > 0 || time > 0)
                        };
                        if (note) data[exId].note = note;
                        localStorage.setItem(storageKey, JSON.stringify(data));
                        importedCount++;
                    }
                } else {
                    if (!data[exId][setIdx]) data[exId][setIdx] = {};
                    const existing = data[exId][setIdx] || {};
                    if (!existing.reps && !existing.weight && !existing.time && !existing.done && !hasRecordedDrops(existing.drops)) {
                        data[exId][setIdx] = {
                            reps: reps || '',
                            weight: weight || '',
                            time: time || '',
                            done: (reps > 0 || weight > 0 || time > 0 || parsedDrops.length > 0),
                            ...(parsedDrops.length > 0 ? { drops: parsedDrops } : {})
                        };
                        if (note) data[exId].note = note;
                        localStorage.setItem(storageKey, JSON.stringify(data));
                        importedCount++;
                    }
                }
            }
        }

        alert(`¡Importación finalizada! Se restauraron o añadieron ${importedCount} series al historial${newConfig ? ' y se restauró la configuración de tu rutina' : ''}.`);
        onComplete(newConfig);
    };

    reader.onerror = function () {
        alert('Error al leer el archivo.');
    };

    reader.readAsText(file);
}

export function exportMasterDict(currentRoutine: RoutineConfig, action: 'share' | 'download' = 'share') {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Maestro de Ejercicios", 14, 22);
    
    const master = getMasterExercises();
    const sorted = Object.values(master).sort((a, b) => a.name.localeCompare(b.name));
    
    const tableData = sorted.map(m => {
        const usedIn = Object.values(currentRoutine)
            .filter(r => r.exercises?.some(ex => ex.id === m.id && ex.isActive !== false))
            .map(r => (r.archived ? `${r.title} (arch.)` : r.title))
            .join(', ');
            
        return [
            m.name,
            m.notes || '-',
            usedIn || 'Ninguna'
        ];
    });

    autoTable(doc, {
        startY: 30,
        head: [['Ejercicio', 'Aclaraciones / Notas', 'Rutinas Activas']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [40, 167, 69] },
        styles: { fontSize: 10, cellPadding: 4 },
        columnStyles: {
            0: { cellWidth: 50, fontStyle: 'bold' },
            1: { cellWidth: 'auto' },
            2: { cellWidth: 50, fontStyle: 'italic', textColor: [100, 100, 100] }
        }
    });

    const fileName = `maestro_ejercicios_${new Date().toISOString().split('T')[0]}.pdf`;
    const blob = doc.output('blob');
    processFile(fileName, blob, action);
}

function formatDateRangeLabel(startStr?: string, endStr?: string): string {
    if (startStr && endStr) return `Desde ${startStr} hasta ${endStr}`;
    if (startStr) return `Desde ${startStr} hasta hoy`;
    if (endStr) return `Hasta ${endStr}`;
    return 'Todos los registros';
}

function buildRoutinesTextSection(
    currentRoutine: RoutineConfig,
    scope: 'active' | 'archived' = 'active',
    selectedGroupKeys?: string[]
): { lines: string[]; groupLabels: string[]; routinesCount: number } {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const routinesToExport = Object.values(currentRoutine).filter(r => {
        const matchesScope = scope === 'archived' ? Boolean(r.archived) : !r.archived;
        if (!matchesScope) return false;
        if (hasGroupFilter && selectedGroupKeys) {
            return selectedGroupKeys.includes(resolveRoutineGroup(r).key);
        }
        return true;
    });

    if (routinesToExport.length === 0) {
        return { lines: [], groupLabels: [], routinesCount: 0 };
    }

    const sections = groupRoutinesBySet(routinesToExport);
    const groupLabels = sections.map(s => s.label);
    const lines: string[] = [];

    sections.forEach(section => {
        lines.push(`## ${section.label.toUpperCase()} (${section.routines.length} ${section.routines.length === 1 ? 'rutina' : 'rutinas'})`);
        lines.push('');

        section.routines.forEach(routine => {
            lines.push(`### ${routine.title}`);
            const activeExs = (routine.exercises || []).filter(ex => ex.isActive !== false);
            const blocks = groupExercisesIntoBlocks(activeExs, routine.supersets);

            if (blocks.length === 0) {
                lines.push('- Sin ejercicios activos.');
                lines.push('');
                return;
            }

            blocks.forEach(block => {
                if (block.type === 'superset') {
                    const { superset, exercises } = block;
                    const effectiveRounds = exercises.length > 0
                        ? Math.max(...exercises.map(e => Math.max(1, e.sets || 1)))
                        : Math.max(1, superset.rounds || 1);
                    const roundsLabel = `Hasta ${effectiveRounds} ${effectiveRounds === 1 ? 'ronda' : 'rondas'}`;
                    const notesSuffix = superset.notes?.trim() ? ` | ${superset.notes.trim()}` : '';
                    lines.push(`#### ${superset.name || 'Superserie'} — ${roundsLabel}${notesSuffix}`);

                    exercises.forEach(ex => {
                        const exDrops = normalizeDropSets(ex.dropSets, Math.max(1, ex.sets || 1));
                        const details: string[] = [`Rondas/Series: ${ex.sets}`];
                        if (exDrops.length > 0) details.push(`Drop Set: ${exDrops.map(n => `R${n}`).join(', ')}`);
                        const target = formatTargetSummary(ex);
                        if (target) details.push(`Objetivo Próx. Vez: ${target}`);
                        lines.push(`- ${ex.name} (${details.join(' | ')})`);

                        if ((ex.warmupSets && ex.warmupSets > 0) || ex.warmupNotes?.trim()) {
                            const wPrefix = ex.warmupSets && ex.warmupSets > 0
                                ? `Precalentamiento (${ex.warmupSets} ${ex.warmupSets === 1 ? 'serie' : 'series'})`
                                : 'Precalentamiento';
                            const wText = ex.warmupNotes?.trim() ? `${wPrefix}: ${ex.warmupNotes.trim()}` : wPrefix;
                            lines.push(`  - ${wText}`);
                        }
                        if (ex.notes?.trim()) {
                            lines.push(`  - Notas: ${ex.notes.trim()}`);
                        }
                    });
                } else {
                    const ex = block.exercise;
                    const exDrops = normalizeDropSets(ex.dropSets, Math.max(1, ex.sets || 1));
                    const details: string[] = [`Series: ${ex.sets}`];
                    if (exDrops.length > 0) details.push(`Drop Set: ${exDrops.map(n => `S${n}`).join(', ')}`);
                    const target = formatTargetSummary(ex);
                    if (target) details.push(`Objetivo Próx. Vez: ${target}`);
                    lines.push(`- ${ex.name} (${details.join(' | ')})`);

                    if ((ex.warmupSets && ex.warmupSets > 0) || ex.warmupNotes?.trim()) {
                        const wPrefix = ex.warmupSets && ex.warmupSets > 0
                            ? `Precalentamiento (${ex.warmupSets} ${ex.warmupSets === 1 ? 'serie' : 'series'})`
                            : 'Precalentamiento';
                        const wText = ex.warmupNotes?.trim() ? `${wPrefix}: ${ex.warmupNotes.trim()}` : wPrefix;
                        lines.push(`  - ${wText}`);
                    }
                    if (ex.notes?.trim()) {
                        lines.push(`  - Notas: ${ex.notes.trim()}`);
                    }
                }
            });

            lines.push('');
        });
    });

    return { lines, groupLabels, routinesCount: routinesToExport.length };
}

function buildWorkoutLogsTextSection(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    onlyArchived = false,
    selectedGroupKeys?: string[]
): { lines: string[]; groupLabels: string[]; daysCount: number; noMatchingRoutines: boolean } {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const shouldFilterRoutines = onlyArchived || hasGroupFilter;
    const matchedRoutines = shouldFilterRoutines
        ? Object.values(currentRoutine).filter(r => {
              const matchesArchive = onlyArchived ? Boolean(r.archived) : !r.archived;
              if (!matchesArchive) return false;
              if (hasGroupFilter && selectedGroupKeys) {
                  return selectedGroupKeys.includes(resolveRoutineGroup(r).key);
              }
              return true;
          })
        : null;
    const allowedRoutineIds = matchedRoutines ? new Set(matchedRoutines.map(r => r.id)) : null;

    if (shouldFilterRoutines && allowedRoutineIds && allowedRoutineIds.size === 0) {
        return { lines: [], groupLabels: [], daysCount: 0, noMatchingRoutines: true };
    }

    const groupLabels = matchedRoutines && hasGroupFilter
        ? groupRoutinesBySet(matchedRoutines).map(s => s.label)
        : [];

    const keys = Object.keys(localStorage)
        .filter(k => k.startsWith('gym_log_'))
        .sort((a, b) => b.localeCompare(a));

    const lines: string[] = [];
    let daysCount = 0;

    keys.forEach(key => {
        const dateStr = key.replace('gym_log_', '');
        if (startStr && dateStr < startStr) return;
        if (endStr && dateStr > endStr) return;

        const data = JSON.parse(localStorage.getItem(key) || '{}');
        if (allowedRoutineIds && (!data.routineId || !allowedRoutineIds.has(data.routineId))) return;

        const rawExKeys = Object.keys(data).filter(
            k => !['_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate', 'routineId'].includes(k)
        );
        if (rawExKeys.length === 0 && !data._day_note_) return;

        daysCount++;
        const matchedRoutine = data.routineId ? currentRoutine[data.routineId] : undefined;
        const routineName = matchedRoutine ? matchedRoutine.title : 'Libre';
        const routineGroupLabel = matchedRoutine ? resolveRoutineGroup(matchedRoutine).label : '';

        lines.push(`### Fecha: ${dateStr} — Rutina: ${routineName}${routineGroupLabel ? ` [${routineGroupLabel}]` : ''}`);

        const metrics: string[] = [];
        if (data.duration) metrics.push(`Duración: ${data.duration}`);
        if (data.calories) metrics.push(`Calorías: ${data.calories} kcal`);
        if (data.avgHeartRate || data.maxHeartRate) {
            metrics.push(`Frecuencia cardíaca: ${data.avgHeartRate || '-'} prom / ${data.maxHeartRate || '-'} máx lpm`);
        }
        if (metrics.length > 0) {
            lines.push(`- Resumen del día: ${metrics.join(' | ')}`);
        }
        if (data._day_note_) {
            lines.push(`- Comentario del día: ${String(data._day_note_).trim()}`);
        }

        const exKeys = sortExKeysByRoutine(rawExKeys, data.routineId, currentRoutine);

        exKeys.forEach(exId => {
            const sets = data[exId];
            if (!sets || typeof sets !== 'object') return;
            const { exName, biserieName, targetSummary } = findExerciseContext(exId, data.routineId, currentRoutine);

            const warmupsObj = sets.warmups && typeof sets.warmups === 'object' ? sets.warmups : null;
            const warmupKeys = warmupsObj
                ? Object.keys(warmupsObj)
                    .filter(wKey => {
                        const w = warmupsObj[wKey];
                        return w && (w.reps || w.weight || w.time || w.done);
                    })
                    .sort((a, b) => Number(a) - Number(b))
                : [];

            const setKeys = Object.keys(sets)
                .filter(
                    k =>
                        k !== 'note' &&
                        k !== 'done' &&
                        k !== 'warmups' &&
                        sets[k] &&
                        (sets[k].reps || sets[k].weight || sets[k].time || sets[k].done || hasRecordedDrops(sets[k].drops))
                )
                .sort((a, b) => Number(a) - Number(b));

            if (warmupKeys.length === 0 && setKeys.length === 0 && !sets.note) return;

            const prefix = biserieName ? `[${biserieName}] ` : '';
            const targetSuffix = targetSummary ? ` | Objetivo: ${targetSummary}` : '';
            lines.push(`#### ${prefix}${exName}${targetSuffix}`);

            if (sets.note) {
                lines.push(`- Nota: ${String(sets.note).trim()}`);
            }

            warmupKeys.forEach(wIdx => {
                const w = warmupsObj[wIdx];
                const parts: string[] = [];
                if (w.reps) parts.push(`${w.reps} reps`);
                if (w.weight) parts.push(`${w.weight} kg`);
                if (w.time) parts.push(`${w.time} s`);
                if (w.done) parts.push('Hecho: Sí');
                lines.push(`- Precalentamiento P${wIdx}: ${parts.join(' | ') || 'Registrado'}`);
            });

            setKeys.forEach(setIdx => {
                const s = sets[setIdx];
                const parts: string[] = [];
                if (s.reps) parts.push(`${s.reps} reps`);
                if (s.weight) parts.push(`${s.weight} kg`);
                if (s.time) parts.push(`${s.time} s`);
                const dropChain = formatDropsChain(s.drops, ' -> ');
                if (dropChain) parts.push(`Drop Set: ${dropChain}`);
                if (s.done) parts.push('Hecho: Sí');
                const label = biserieName ? `Ronda ${setIdx}` : `Serie ${setIdx}`;
                lines.push(`- ${label}: ${parts.join(' | ') || 'Registrado'}`);
            });
        });

        lines.push('');
    });

    return { lines, groupLabels, daysCount, noMatchingRoutines: false };
}

function buildMasterDictTextSection(currentRoutine: RoutineConfig): { lines: string[]; count: number } {
    const master = getMasterExercises();
    const sorted = Object.values(master).sort((a, b) => a.name.localeCompare(b.name));
    const lines: string[] = [];

    sorted.forEach(m => {
        const usedIn = Object.values(currentRoutine)
            .filter(r => r.exercises?.some(ex => ex.id === m.id && ex.isActive !== false))
            .map(r => (r.archived ? `${r.title} (archivada)` : r.title))
            .join(', ');

        lines.push(`### ${m.name}`);
        lines.push(`- Aclaraciones / Notas técnicas: ${m.notes?.trim() || 'Sin notas registradas.'}`);
        lines.push(`- Presente en rutinas: ${usedIn || 'Ninguna'}`);
        lines.push('');
    });

    return { lines, count: sorted.length };
}

export function exportRoutinesTXT(
    currentRoutine: RoutineConfig,
    action: 'share' | 'download' = 'share',
    scope: 'active' | 'archived' = 'active',
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const { lines, groupLabels, routinesCount } = buildRoutinesTextSection(currentRoutine, scope, selectedGroupKeys);

    if (routinesCount === 0) {
        alert(
            hasGroupFilter
                ? 'No hay rutinas en los Sets seleccionados para exportar.'
                : scope === 'archived'
                    ? 'No tenés rutinas archivadas para exportar.'
                    : 'No tenés rutinas activas para exportar.'
        );
        return;
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const title = scope === 'archived'
        ? (hasGroupFilter ? `Plantillas de Rutinas Archivadas — ${groupLabels.join(', ')}` : 'Plantillas de Rutinas Archivadas')
        : (hasGroupFilter ? `Plantillas de Rutinas Activas — ${groupLabels.join(', ')}` : 'Plantillas de Rutinas Activas');

    const headerLines = [
        `# ${title}`,
        `Generado desde Gym Tracker (Versión 13.1) el ${todayIso}`,
        `Sets incluidos: ${groupLabels.join(', ')}`,
        `Total de rutinas: ${routinesCount}`,
        '',
        '---',
        ''
    ];

    const txtContent = [...headerLines, ...lines].join('\n');
    const slug = hasGroupFilter ? formatGroupsSlug(groupLabels) : '';
    const fileName = scope === 'archived'
        ? (slug ? `plantillas_archivadas_${slug}_${todayIso}.txt` : `plantillas_archivadas_${todayIso}.txt`)
        : (slug ? `plantillas_${slug}_${todayIso}.txt` : `plantillas_rutinas_${todayIso}.txt`);
    const blob = new Blob([txtContent], { type: 'text/plain' });
    processFile(fileName, blob, action);
}

export function exportArchivedRoutinesTXT(
    currentRoutine: RoutineConfig,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    exportRoutinesTXT(currentRoutine, action, 'archived', selectedGroupKeys);
}

export function exportLogsTXT(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    onlyArchived = false,
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const { lines, groupLabels, daysCount, noMatchingRoutines } = buildWorkoutLogsTextSection(
        currentRoutine,
        startStr,
        endStr,
        onlyArchived,
        selectedGroupKeys
    );

    if (noMatchingRoutines) {
        alert(
            hasGroupFilter
                ? 'No hay rutinas en los Sets seleccionados para exportar.'
                : 'No tenés rutinas archivadas para exportar.'
        );
        return;
    }

    if (daysCount === 0) {
        alert(
            hasGroupFilter
                ? 'No hay registros para los Sets seleccionados en este rango.'
                : onlyArchived
                    ? 'No hay registros de rutinas archivadas en este rango.'
                    : 'No hay datos guardados para exportar en este rango.'
        );
        return;
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const title = onlyArchived
        ? (groupLabels.length > 0 ? `Registros de Rutinas Archivadas — ${groupLabels.join(', ')}` : 'Registros de Rutinas Archivadas')
        : (groupLabels.length > 0 ? `Reporte de Entrenamientos — ${groupLabels.join(', ')}` : 'Reporte de Entrenamientos');

    const headerLines = [
        `# ${title}`,
        `Generado desde Gym Tracker (Versión 13.1) el ${todayIso}`,
        `Rango de fechas: ${formatDateRangeLabel(startStr, endStr)}`,
        `Sets incluidos: ${groupLabels.length > 0 ? groupLabels.join(', ') : (onlyArchived ? 'Todas las archivadas' : 'Todos')}`,
        `Días registrados en el reporte: ${daysCount}`,
        '',
        '---',
        ''
    ];

    const txtContent = [...headerLines, ...lines].join('\n');
    const slug = groupLabels.length > 0 ? formatGroupsSlug(groupLabels) : '';
    const fileName = onlyArchived
        ? (slug ? `gym_archivadas_${slug}_${todayIso}.txt` : `gym_archivadas_registros_${todayIso}.txt`)
        : (slug ? `gym_export_${slug}_${todayIso}.txt` : `gym_export_${todayIso}.txt`);
    const blob = new Blob([txtContent], { type: 'text/plain' });
    processFile(fileName, blob, action);
}

export function exportArchivedLogsTXT(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    exportLogsTXT(currentRoutine, startStr, endStr, action, true, selectedGroupKeys);
}

export function exportMasterDictTXT(
    currentRoutine: RoutineConfig,
    action: 'share' | 'download' = 'share'
) {
    const { lines, count } = buildMasterDictTextSection(currentRoutine);
    if (count === 0) {
        alert('No tenés ejercicios en el maestro para exportar.');
        return;
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const headerLines = [
        '# Maestro de Ejercicios (Diccionario Técnico)',
        `Generado desde Gym Tracker (Versión 13.1) el ${todayIso}`,
        `Total de ejercicios: ${count}`,
        '',
        '---',
        ''
    ];

    const txtContent = [...headerLines, ...lines].join('\n');
    const fileName = `maestro_ejercicios_${todayIso}.txt`;
    const blob = new Blob([txtContent], { type: 'text/plain' });
    processFile(fileName, blob, action);
}

export function exportNotebookLMAllInOneTXT(
    currentRoutine: RoutineConfig,
    startStr?: string,
    endStr?: string,
    action: 'share' | 'download' = 'share',
    selectedGroupKeys?: string[]
) {
    const hasGroupFilter = Boolean(selectedGroupKeys && selectedGroupKeys.length > 0);
    const routinesSec = buildRoutinesTextSection(currentRoutine, 'active', selectedGroupKeys);
    const logsSec = buildWorkoutLogsTextSection(currentRoutine, startStr, endStr, false, selectedGroupKeys);
    const masterSec = buildMasterDictTextSection(currentRoutine);

    if (routinesSec.routinesCount === 0 && logsSec.daysCount === 0 && masterSec.count === 0) {
        alert('No hay datos disponibles para generar el archivo Todo en Uno.');
        return;
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const effectiveGroupLabels = routinesSec.groupLabels.length > 0
        ? routinesSec.groupLabels
        : logsSec.groupLabels;

    const lines: string[] = [
        '# Gym Tracker — Archivo Completo para Google Drive y NotebookLM',
        `Generado el ${todayIso} (Versión 13.1)`,
        `Rango de entrenamientos: ${formatDateRangeLabel(startStr, endStr)}`,
        `Sets incluidos: ${hasGroupFilter && effectiveGroupLabels.length > 0 ? effectiveGroupLabels.join(', ') : 'Todos los Sets activos'}`,
        `Contenido: ${routinesSec.routinesCount} rutinas activas | ${logsSec.daysCount} días de entrenamiento | ${masterSec.count} ejercicios en el maestro`,
        '',
        '============================================================',
        '# 1. PLANTILLAS DE RUTINAS ACTIVAS',
        '============================================================',
        ''
    ];

    if (routinesSec.routinesCount > 0) {
        lines.push(...routinesSec.lines);
    } else {
        lines.push('No hay rutinas activas para los Sets seleccionados.');
        lines.push('');
    }

    lines.push(
        '============================================================',
        '# 2. HISTORIAL DE RENDIMIENTO DIARIO',
        '============================================================',
        ''
    );

    if (logsSec.daysCount > 0) {
        lines.push(...logsSec.lines);
    } else {
        lines.push('No hay registros de entrenamiento en el rango y Sets seleccionados.');
        lines.push('');
    }

    lines.push(
        '============================================================',
        '# 3. MAESTRO DE EJERCICIOS (NOTAS TÉCNICAS)',
        '============================================================',
        ''
    );

    if (masterSec.count > 0) {
        lines.push(...masterSec.lines);
    } else {
        lines.push('No hay ejercicios cargados en el maestro.');
        lines.push('');
    }

    const txtContent = lines.join('\n');
    const slug = hasGroupFilter && effectiveGroupLabels.length > 0
        ? formatGroupsSlug(effectiveGroupLabels)
        : '';
    const fileName = slug
        ? `gym_notebooklm_${slug}_${todayIso}.txt`
        : `gym_notebooklm_completo_${todayIso}.txt`;
    const blob = new Blob([txtContent], { type: 'text/plain' });
    processFile(fileName, blob, action);
}

