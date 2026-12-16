import React, { useState, useEffect, useRef } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { ChevronLeft, BookOpen, GripVertical, ArrowUpDown, ChevronRight, ChevronDown, ChevronUp, PenLine, Plus, Unlock, Lock, Download, Upload, Timer as TimerIcon, History, X, Home, Calendar, CheckCircle, Settings, Archive, ArchiveRestore, Check, FolderOpen, FileText } from 'lucide-react';
import { RoutineConfig, DayLog, Exercise, Routine, SetData } from './types';
import { loadRoutineConfig, saveRoutineConfig, getDayLog, saveDayLog, getLastDayMetrics, getMasterExercises, updateMasterExerciseNote, deleteMasterExercise } from './utils/storage';
import MasterManagerModal from './components/MasterManagerModal';
import { runDeepCleanDeduplication } from './utils/dedup';
import {
  exportCSV,
  exportJSON,
  exportPDF,
  importFile,
  exportRoutinesPDF,
  exportMasterDict,
  exportArchivedRoutinesPDF,
  exportArchivedPDF,
  exportArchivedCSV,
  exportRoutinesTXT,
  exportArchivedRoutinesTXT,
  exportLogsTXT,
  exportArchivedLogsTXT,
  exportMasterDictTXT,
  exportNotebookLMAllInOneTXT
} from './utils/exportImport';
import ExerciseCard from './components/ExerciseCard';
import BiserieCard from './components/BiserieCard';
import TimerPanel from './components/TimerPanel';
import AddExerciseModal from './components/AddExerciseModal';
import RoutineHistoryModal from './components/RoutineHistoryModal';
import EditRoutineView from './components/EditRoutineView';
import CalendarView from './components/CalendarView';
import { groupExercisesIntoBlocks, hasRecordedDrops, hasRecordedWarmups, groupRoutinesBySet, getAllKnownGroups } from './utils/routineBlocks';

const setEntryHasData = (entry: any): boolean =>
  Boolean(entry && typeof entry === 'object' && (entry.reps || entry.weight || entry.time || entry.done || hasRecordedDrops(entry.drops)));

const exerciseLogHasData = (exData: any): boolean => {
  if (!exData || typeof exData !== 'object') return false;
  if (hasRecordedWarmups(exData.warmups)) return true;
  return Object.keys(exData).some(
    (setKey) => setKey !== 'note' && setKey !== 'warmups' && setEntryHasData(exData[setKey])
  );
};

const SortableRoutineItem: React.FC<{ routine: Routine, onEdit: () => void, onStart: () => void }> = ({ routine, onEdit, onStart }) => {
    const controls = useDragControls();
    return (
        <Reorder.Item value={routine} dragListener={false} dragControls={controls}>
            <div className="bg-slate-900 border border-white/5 rounded-3xl p-4 flex gap-4 hover:border-white/10 transition-colors group mb-4">
                <div 
                    onPointerDown={(e) => controls.start(e)}
                    className="flex flex-col items-center justify-center cursor-grab active:cursor-grabbing opacity-50 hover:opacity-100 p-2 touch-none"
                >
                    <GripVertical className="w-5 h-5 text-gray-400" />
                </div>
                <div className="flex-1 flex flex-col gap-4">
                    <div className="flex justify-between items-start">
                        <div>
                            <h4 className="text-xl font-bold text-white group-hover:text-emerald-400 transition-colors mb-1">{routine.title}</h4>
                            <div className="text-sm text-gray-500 tabular-nums">
                              {routine.exercises?.filter(e => e.isActive !== false).length || 0} ejercicios
                              {routine.supersets && Object.keys(routine.supersets).length > 0 && (
                                <span> · {Object.keys(routine.supersets).length} {Object.keys(routine.supersets).length === 1 ? 'superserie' : 'superseries'}</span>
                              )}
                            </div>
                        </div>
                        <button onClick={onEdit} className="bg-black/40 text-gray-400 hover:text-white p-2.5 rounded-xl border border-white/5 hover:border-white/20 transition-all cursor-pointer">
                            <PenLine className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </Reorder.Item>
    );
}

export default function App() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [routineConfig, setRoutineConfig] = useState<RoutineConfig>({});
  const [dayLog, setDayLog] = useState<DayLog>({});
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isMasterManagerOpen, setIsMasterManagerOpen] = useState(false);
  const [isReorderingRoutines, setIsReorderingRoutines] = useState(false);
  const [isSelectingToArchive, setIsSelectingToArchive] = useState(false);
  const [selectedForArchive, setSelectedForArchive] = useState<string[]>([]);
  const [isArchivedOpen, setIsArchivedOpen] = useState(false);
  const [activeGroupFilter, setActiveGroupFilter] = useState<string>('ALL');
  const [selectedExportGroups, setSelectedExportGroups] = useState<string[]>([]);
  const [selectedArchivedExportGroups, setSelectedArchivedExportGroups] = useState<string[]>([]);
  const [exportRangeType, setExportRangeType] = useState<'30_days' | 'custom' | 'all'>('30_days');
  const [exportStartDate, setExportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [exportEndDate, setExportEndDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [routineForHistory, setRoutineForHistory] = useState<Routine | null>(null);
  const [currentView, _setCurrentView] = useState<'home' | 'workout' | 'edit_routine' | 'calendar'>('home');
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);

  const unlinkRoutineFromDayRef = useRef<() => void>(() => {});
  const currentLogHasDataRef = useRef(false);
  const currentViewRef = useRef(currentView);
  const editingRoutineIdRef = useRef(editingRoutineId);
  const routineConfigRef = useRef(routineConfig);

  useEffect(() => {
    currentLogHasDataRef.current = currentLogHasData;
    currentViewRef.current = currentView;
    unlinkRoutineFromDayRef.current = unlinkRoutineFromDay;
    editingRoutineIdRef.current = editingRoutineId;
    routineConfigRef.current = routineConfig;
  });

  const setCurrentView = (view: 'home' | 'workout' | 'edit_routine' | 'calendar') => {
    _setCurrentView((prev) => {
      if (prev !== view) {
        window.history.pushState({ view }, '', view === 'home' ? window.location.pathname : '#' + view);
      }
      return view;
    });
  };

  const openHistoryModal = (routine: Routine) => {
      setRoutineForHistory(routine);
      window.history.pushState({ modal: 'history', view: currentView }, '', '#history');
  };

  const closeHistoryModal = () => {
      setRoutineForHistory(null);
      if (window.history.state?.modal === 'history') {
          window.history.back();
      }
  };

  const openExportModal = () => {
      setIsExportModalOpen(true);
      window.history.pushState({ modal: 'export', view: currentView }, '', '#export');
  };

  const closeExportModal = () => {
      setIsExportModalOpen(false);
          setIsMasterManagerOpen(false);
      if (window.history.state?.modal === 'export') {
          window.history.back();
      }
  };

  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (routineForHistory || isExportModalOpen || isMasterManagerOpen) {
          setRoutineForHistory(null);
          setIsExportModalOpen(false);
      }

      let nextView = 'home';
      if (e.state && e.state.view) {
        nextView = e.state.view;
      } else if (window.location.hash) {
        const hashView = window.location.hash.substring(1) as any;
        if (['home', 'workout', 'edit_routine', 'calendar'].includes(hashView)) {
           nextView = hashView;
        }
      }
      
      if (currentViewRef.current === 'workout' && nextView === 'home' && !currentLogHasDataRef.current) {
          unlinkRoutineFromDayRef.current();
      }

      if (currentViewRef.current === 'edit_routine' && editingRoutineIdRef.current) {
          const r = routineConfigRef.current[editingRoutineIdRef.current];
          if (r && r.title === 'Nueva Rutina' && (!r.exercises || r.exercises.length === 0)) {
              const newConf = { ...routineConfigRef.current };
              delete newConf[editingRoutineIdRef.current];
              setRoutineConfig(newConf);
              saveRoutineConfig(newConf);
          }
          setEditingRoutineId(null);
      }

      _setCurrentView(nextView as any);
    };
    window.addEventListener('popstate', handlePopState);
    if (!window.location.hash || window.location.hash === '#home') {
        window.history.replaceState({ view: 'home' }, '', window.location.pathname);
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Compute Exercise Bank using Master Dictionary
  const allExercisesMap = new Map<string, Exercise>();
  const masterDict = getMasterExercises();
  
  // First load from master
  Object.values(masterDict).forEach(m => {
      allExercisesMap.set(m.id, { id: m.id, name: m.name, notes: m.notes, sets: 3, isActive: true });
  });

  // Then overlay any runtime specific defaults from routines (like sets, hasTime)
  (Object.values(routineConfig) as Routine[]).forEach(day => {
    day.exercises?.forEach(ex => {
      if (allExercisesMap.has(ex.id)) {
          const existing = allExercisesMap.get(ex.id)!;
          // Keep the master notes, but update sets/hasTime if missing
          existing.sets = ex.sets || existing.sets;
          existing.hasTime = ex.hasTime !== undefined ? ex.hasTime : existing.hasTime;
      } else {
          allExercisesMap.set(ex.id, ex);
      }
    });
  });

  let activeRoutineId = currentView === 'edit_routine' ? editingRoutineId : dayLog.routineId;

  let currentLogHasData = false;
  if (dayLog) {
     for (const key of Object.keys(dayLog)) {
        if (!['routineId', '_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate'].includes(key)) {
           if (exerciseLogHasData(dayLog[key])) {
              currentLogHasData = true;
              break;
           }
        }
     }
  }

  let currentDayRoutine = activeRoutineId ? routineConfig[activeRoutineId] : null;

  if (!currentDayRoutine && currentLogHasData) {
      activeRoutineId = "historic_imported";
      
      const historicExercises: Exercise[] = [];
      Object.keys(dayLog).forEach(key => {
          if (!['routineId', '_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate'].includes(key)) {
              const existingEx = allExercisesMap.get(key);
              historicExercises.push(existingEx || {
                  id: key,
                  name: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                  notes: '',
                  sets: Object.keys(dayLog[key]).filter(k => k !== 'note' && k !== 'warmups').length || 1,
              });
          }
      });
      
      currentDayRoutine = {
          id: "historic_imported",
          title: "Histórico Libre",
          exercises: historicExercises,
      };
  }

  const lastDayMetrics = getLastDayMetrics(currentDate, currentDayRoutine);

  useEffect(() => {
    runDeepCleanDeduplication();
    setRoutineConfig(loadRoutineConfig());
  }, [refreshTrigger]);

  useEffect(() => {
    const log = getDayLog(currentDate);
    const routines = loadRoutineConfig();
    
    // SELF HEALING FOR CORRUPTED routineId
    const loggedExerciseIds = Object.keys(log).filter(key => 
        !['routineId', '_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate'].includes(key) &&
        exerciseLogHasData(log[key])
    );

    if (loggedExerciseIds.length > 0 && log.routineId && routines[log.routineId]) {
        const currentRoutineExIds = routines[log.routineId].exercises.map((e: any) => e.id);
        const hasMatchingEx = loggedExerciseIds.some(id => currentRoutineExIds.includes(id));
        
        if (!hasMatchingEx) {
            let bestMatchId = null;
            let bestMatchCount = 0;
            for (const rId of Object.keys(routines)) {
                if (rId === log.routineId) continue;
                const rExIds = routines[rId].exercises.map((e: any) => e.id);
                const matchCount = loggedExerciseIds.filter(id => rExIds.includes(id)).length;
                if (matchCount > bestMatchCount) {
                    bestMatchCount = matchCount;
                    bestMatchId = rId;
                }
            }
            if (bestMatchId) {
                log.routineId = bestMatchId;
                saveDayLog(currentDate, log);
            }
        }
    }

    setDayLog(log);
  }, [currentDate, refreshTrigger]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.target instanceof HTMLElement) {
        if (e.target.tagName.toLowerCase() === 'textarea') {
          return; // Allow newlines in textareas
        }
        
        const focusableElements = Array.from(document.querySelectorAll('input, textarea, select'))
          .filter(el => !(el as HTMLInputElement).disabled && (el as HTMLElement).tabIndex !== -1);
        
        const index = focusableElements.indexOf(e.target as HTMLElement);
        if (index > -1 && index < focusableElements.length - 1) {
          e.preventDefault();
          (focusableElements[index + 1] as HTMLElement).focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const changeDate = (days: number) => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + days);
    setCurrentDate(newDate);
  };

  const handleDayNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newLog = { ...dayLog, _day_note_: e.target.value };
    setDayLog(newLog);
    saveDayLog(currentDate, newLog);
  };

  const handleDayMetricChange = (field: string, value: string) => {
    const newLog = { ...dayLog, [field]: value };
    setDayLog(newLog);
    saveDayLog(currentDate, newLog);
  };

  const handleExport = () => {
    openExportModal();
  };

  const resolveExportRange = () => {
    let startStr: string | undefined;
    let endStr: string | undefined;

    if (exportRangeType === '30_days') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      startStr = d.toISOString().split('T')[0];
    } else if (exportRangeType === 'custom') {
      startStr = exportStartDate;
      endStr = exportEndDate;
    }

    return { startStr, endStr };
  };

  const executeExport = (
    type: 'csv' | 'json' | 'pdf' | 'txt' | 'notebooklm' | 'all',
    action: 'share' | 'download' = 'share'
  ) => {
    const { startStr, endStr } = resolveExportRange();
    const activeGroupKeys = validSelectedExportGroups.length > 0 ? validSelectedExportGroups : undefined;

    if (type === 'csv' || type === 'all') {
      exportCSV(routineConfig, startStr, endStr, action, false, activeGroupKeys);
    }
    if (type === 'json' || type === 'all') {
      exportJSON(routineConfig, startStr, endStr, action);
    }
    if (type === 'pdf' || type === 'all') {
      exportPDF(routineConfig, startStr, endStr, action, false, activeGroupKeys);
    }
    if (type === 'txt') {
      exportLogsTXT(routineConfig, startStr, endStr, action, false, activeGroupKeys);
    }
    if (type === 'notebooklm') {
      exportNotebookLMAllInOneTXT(routineConfig, startStr, endStr, action, activeGroupKeys);
    }

    closeExportModal();
  };

  const executeArchivedExport = (
    type: 'templates_pdf' | 'templates_txt' | 'logs_pdf' | 'logs_txt' | 'logs_csv',
    action: 'share' | 'download' = 'share'
  ) => {
    const { startStr, endStr } = resolveExportRange();
    const archivedGroupKeys =
      validSelectedArchivedExportGroups.length > 0 ? validSelectedArchivedExportGroups : undefined;

    if (type === 'templates_pdf') {
      exportArchivedRoutinesPDF(routineConfig, action, archivedGroupKeys);
    } else if (type === 'templates_txt') {
      exportArchivedRoutinesTXT(routineConfig, action, archivedGroupKeys);
    } else if (type === 'logs_pdf') {
      exportArchivedPDF(routineConfig, startStr, endStr, action, archivedGroupKeys);
    } else if (type === 'logs_txt') {
      exportArchivedLogsTXT(routineConfig, startStr, endStr, action, archivedGroupKeys);
    } else if (type === 'logs_csv') {
      exportArchivedCSV(routineConfig, startStr, endStr, action, archivedGroupKeys);
    }

    closeExportModal();
  };

  const archiveRoutines = (routineIds: string[]) => {
    if (routineIds.length === 0) return;
    const idSet = new Set(routineIds);
    const newConfig: RoutineConfig = {};
    Object.keys(routineConfig).forEach((rId) => {
      const r = routineConfig[rId];
      newConfig[rId] = idSet.has(rId) ? { ...r, archived: true } : r;
    });
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
    setIsSelectingToArchive(false);
    setSelectedForArchive([]);
  };

  const unarchiveRoutines = (routineIds: string[]) => {
    if (routineIds.length === 0) return;
    const idSet = new Set(routineIds);
    const newConfig: RoutineConfig = {};
    Object.keys(routineConfig).forEach((rId) => {
      const r = routineConfig[rId];
      if (idSet.has(rId)) {
        const restored: Routine = { ...r };
        delete restored.archived;
        newConfig[rId] = restored;
      } else {
        newConfig[rId] = r;
      }
    });
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const unarchiveRoutine = (routineId: string) => {
    unarchiveRoutines([routineId]);
  };

  const toggleSelectForArchive = (routineId: string) => {
    setSelectedForArchive((prev) =>
      prev.includes(routineId) ? prev.filter((id) => id !== routineId) : [...prev, routineId]
    );
  };

  const toggleArchiveGroup = (groupRoutines: Routine[]) => {
    const ids = groupRoutines.map(r => r.id);
    if (ids.length === 0) return;
    setSelectedForArchive((prev) => {
      const allSelected = ids.every(id => prev.includes(id));
      if (allSelected) {
        return prev.filter(id => !ids.includes(id));
      }
      return Array.from(new Set([...prev, ...ids]));
    });
  };

  const toggleExportGroup = (groupKey: string) => {
    setSelectedExportGroups((prev) =>
      prev.includes(groupKey) ? prev.filter(k => k !== groupKey) : [...prev, groupKey]
    );
  };

  const toggleArchivedExportGroup = (groupKey: string) => {
    setSelectedArchivedExportGroups((prev) =>
      prev.includes(groupKey) ? prev.filter(k => k !== groupKey) : [...prev, groupKey]
    );
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importFile(file, routineConfig, (newConfig) => {
        if (newConfig) {
          setRoutineConfig(newConfig);
          saveRoutineConfig(newConfig);
        }
        setRefreshTrigger(prev => prev + 1);
        if (fileInputRef.current) fileInputRef.current.value = '';
      });
    }
  };

  const dayIndex = currentDate.getDay(); // Mantenido solo si se necesita, pero ya no rige la app
  
  const activeExercises = currentDayRoutine?.exercises?.filter(ex => ex.isActive !== false) || [];
  const inactiveExercises = currentDayRoutine?.exercises?.filter(ex => ex.isActive === false) || [];

  const updateRoutineTitle = (title: string) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, title }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const createNewRoutine = () => {
    const rId = 'routine_' + Date.now();
    const newRoutine = {
      id: rId,
      title: 'Nueva Rutina',
      exercises: []
    };
    const newConfig = { ...routineConfig, [rId]: newRoutine };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
    handleDayMetricChange('routineId', rId);
  };

  const unlinkRoutineFromDay = () => {
    const newLog = { ...dayLog };
    delete newLog.routineId;
    setDayLog(newLog);
    saveDayLog(currentDate, newLog);
  };

  const deleteCurrentRoutine = () => {
    if (!activeRoutineId || !currentDayRoutine) return;
    if (!window.confirm(`¿Seguro que querés borrar permanentemente la rutina "${currentDayRoutine.title}"? Perderás su configuración global (no el historial pasado).`)) return;
    const newConfig = { ...routineConfig };
    delete newConfig[activeRoutineId];
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
    unlinkRoutineFromDay();
  };

  const selectRoutineForDay = (id: string) => {
    handleDayMetricChange('routineId', id);
  };

  const startRoutineToday = (routineId: string) => {
      const today = new Date();
      const tLog = getDayLog(today);
      
      let tLogHasData = false;
      if (tLog) {
         for (const key of Object.keys(tLog)) {
            if (!['routineId', '_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate'].includes(key)) {
               if (exerciseLogHasData(tLog[key])) {
                  tLogHasData = true;
                  break;
               }
            }
         }
      }

      if (tLog.routineId && tLog.routineId !== routineId && tLogHasData) {
          if (!window.confirm("Ya tienes datos en otra rutina de hoy. Si la cambiás, los descartarás en esta vista. ¿Continuar y cambiar?")) {
              return;
          }
      }
      
      const newLog = { ...tLog, routineId };
      saveDayLog(today, newLog);
      setCurrentDate(today);
      setRefreshTrigger(prev => prev + 1);
      setCurrentView('workout');
  };

  const createNewRoutineFromHome = () => {
    const rId = 'routine_' + Date.now();
    const newRoutine = {
      id: rId,
      title: 'Nueva Rutina',
      exercises: []
    };
    const newConfig = { ...routineConfig, [rId]: newRoutine };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
    
    // Switch to edit routine view for the new template
    setEditingRoutineId(rId);
    setCurrentView('edit_routine');
  };

  const todayDateObj = new Date();
  const todayLogState = getDayLog(todayDateObj);
  const todayRoutineId = todayLogState.routineId;
  const todayRoutineObjRaw = todayRoutineId ? routineConfig[todayRoutineId] : null;
  const todayHasFinishedMetrics = !!(todayLogState.calories || todayLogState.duration || todayLogState.avgHeartRate || todayLogState.maxHeartRate);

  let todayHasExerciseData = false;
  if (todayLogState) {
    for (const key of Object.keys(todayLogState)) {
      if (!['routineId', '_day_note_', 'calories', 'duration', 'avgHeartRate', 'maxHeartRate'].includes(key)) {
         if (exerciseLogHasData(todayLogState[key])) {
            todayHasExerciseData = true;
            break;
         }
      }
    }
  }

  const todayRoutineObj = (todayHasExerciseData || todayHasFinishedMetrics) ? todayRoutineObjRaw : null;

  const moveExercise = (exIndex: number, direction: number) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newExercises = [...currentDayRoutine.exercises];
    // Find the actual index in the full array
    const activeEx = activeExercises[exIndex];
    const actualIndex = newExercises.findIndex(e => e.id === activeEx.id);
    
    // Find the target active exercise to swap with
    const targetActiveEx = activeExercises[exIndex + direction];
    if (!targetActiveEx) return;
    const targetActualIndex = newExercises.findIndex(e => e.id === targetActiveEx.id);

    // Swap
    const temp = newExercises[actualIndex];
    newExercises[actualIndex] = newExercises[targetActualIndex];
    newExercises[targetActualIndex] = temp;

    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const toggleExerciseActive = (exId: string, isActive: boolean) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newExercises = currentDayRoutine.exercises.map(ex => 
      ex.id === exId ? { ...ex, isActive } : ex
    );
    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const updateExerciseNotes = (exId: string, newNotes: string) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newExercises = currentDayRoutine.exercises.map(ex => 
      ex.id === exId ? { ...ex, notes: newNotes } : ex
    );
    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const changeSets = (exId: string, delta: number) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newExercises = currentDayRoutine.exercises.map(ex => {
      if (ex.id === exId) {
        const newSets = Math.max(1, ex.sets + delta);
        return { ...ex, sets: newSets };
      }
      return ex;
    });
    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const addExercise = (exercise: Exercise) => {
    if (!activeRoutineId || !currentDayRoutine) return;
    const newExercises = [...(currentDayRoutine.exercises || [])];
    const existingIdx = newExercises.findIndex(e => e.id === exercise.id);
    
    if (existingIdx >= 0) {
      newExercises[existingIdx] = { ...exercise, isActive: true };
    } else {
      newExercises.push(exercise);
    }

    const newConfig = {
      ...routineConfig,
      [activeRoutineId]: { ...currentDayRoutine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const updateExerciseLog = (exId: string, setIdx: number, field: string, value: any) => {
    const exLog = dayLog[exId] || {};
    const setLog = (exLog[setIdx] as SetData | undefined) || {};
    
    const newSetLog: any = { ...setLog };
    if (value === undefined) {
      delete newSetLog[field];
    } else {
      newSetLog[field] = value;
    }

    if (newSetLog.reps || newSetLog.weight || newSetLog.time || hasRecordedDrops(newSetLog.drops)) {
      newSetLog.done = true;
    }

    const newExLog = { ...exLog, [setIdx]: newSetLog };
    const newDayLog = { ...dayLog, [exId]: newExLog };
    
    setDayLog(newDayLog);
    saveDayLog(currentDate, newDayLog);
  };

  const toggleSetDone = (exId: string, setIdx: number) => {
    const exLog = dayLog[exId] || {};
    const setLog = (exLog[setIdx] as SetData | undefined) || {};
    
    const newSetLog = { ...setLog, done: !setLog.done };
    const newExLog = { ...exLog, [setIdx]: newSetLog };
    const newDayLog = { ...dayLog, [exId]: newExLog };
    
    setDayLog(newDayLog);
    saveDayLog(currentDate, newDayLog);
  };

  const updateWarmupLog = (exId: string, warmupIdx: number, field: string, value: any) => {
    const exLog = dayLog[exId] || {};
    const prevWarmups = exLog.warmups || {};
    const warmupLog = prevWarmups[warmupIdx] || {};

    const newWarmupLog: any = { ...warmupLog };
    if (value === undefined) {
      delete newWarmupLog[field];
    } else {
      newWarmupLog[field] = value;
    }

    if (newWarmupLog.reps || newWarmupLog.weight || newWarmupLog.time) {
      newWarmupLog.done = true;
    }

    const newExLog = {
      ...exLog,
      warmups: {
        ...prevWarmups,
        [warmupIdx]: newWarmupLog,
      },
    };
    const newDayLog = { ...dayLog, [exId]: newExLog };

    setDayLog(newDayLog);
    saveDayLog(currentDate, newDayLog);
  };

  const toggleWarmupDone = (exId: string, warmupIdx: number) => {
    const exLog = dayLog[exId] || {};
    const prevWarmups = exLog.warmups || {};
    const warmupLog = prevWarmups[warmupIdx] || {};

    const newWarmupLog = { ...warmupLog, done: !warmupLog.done };
    const newExLog = {
      ...exLog,
      warmups: {
        ...prevWarmups,
        [warmupIdx]: newWarmupLog,
      },
    };
    const newDayLog = { ...dayLog, [exId]: newExLog };

    setDayLog(newDayLog);
    saveDayLog(currentDate, newDayLog);
  };

  const updateSessionNote = (exId: string, note: string) => {
    const exLog = dayLog[exId] || {};
    const newExLog = { ...exLog, note };
    const newDayLog = { ...dayLog, [exId]: newExLog };
    
    setDayLog(newDayLog);
    saveDayLog(currentDate, newDayLog);
  };

  const updateExerciseTarget = (routineId: string | null | undefined, exId: string, targetWeight: string, targetReps: string) => {
    if (!routineId || !routineConfig[routineId]) return;
    const routine = routineConfig[routineId];
    const newExercises = routine.exercises.map(ex => {
      if (ex.id !== exId) return ex;
      const updated: Exercise = { ...ex };
      if (targetWeight) updated.targetWeight = targetWeight;
      else delete updated.targetWeight;
      if (targetReps) updated.targetReps = targetReps;
      else delete updated.targetReps;
      return updated;
    });
    const newConfig = {
      ...routineConfig,
      [routineId]: { ...routine, exercises: newExercises }
    };
    setRoutineConfig(newConfig);
    saveRoutineConfig(newConfig);
  };

  const renameExerciseGlobally = (exId: string, newName: string, newNotes?: string): string | null => {
    const trimmedName = newName.trim();
    if (!trimmedName) {
      return 'El nombre del ejercicio no puede quedar vacío.';
    }

    const currentMaster = getMasterExercises();
    const duplicateInMaster = Object.values(currentMaster).find(
      m => m.id !== exId && m.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicateInMaster) {
      return `Ya existe otro ejercicio llamado "${duplicateInMaster.name}".`;
    }

    for (const ex of allExercisesMap.values()) {
      if (ex.id !== exId && ex.name.trim().toLowerCase() === trimmedName.toLowerCase()) {
        return `Ya existe otro ejercicio llamado "${ex.name}".`;
      }
    }

    const resolvedNotes =
      newNotes !== undefined
        ? newNotes.trim()
        : (currentMaster[exId]?.notes ?? allExercisesMap.get(exId)?.notes ?? '');

    updateMasterExerciseNote(exId, trimmedName, resolvedNotes);

    const newConfig: RoutineConfig = {};
    let configChanged = false;
    Object.keys(routineConfig).forEach(rId => {
      const r = routineConfig[rId];
      let routineModified = false;
      const updatedExercises = (r.exercises || []).map(ex => {
        if (ex.id !== exId) return ex;
        routineModified = true;
        configChanged = true;
        return {
          ...ex,
          name: trimmedName,
          ...(newNotes !== undefined ? { notes: resolvedNotes } : {})
        };
      });
      newConfig[rId] = routineModified ? { ...r, exercises: updatedExercises } : r;
    });

    if (configChanged) {
      setRoutineConfig(newConfig);
      saveRoutineConfig(newConfig);
    }

    return null;
  };

  const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  let dateStr = currentDate.toLocaleDateString('es-AR', dateOptions);
  dateStr = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

  const isToday = new Date().toDateString() === currentDate.toDateString();

  // Filter out exercises that are already active TODAY
  const activeIdsToday = new Set(activeExercises.map(e => e.id));
  const exerciseBank = Array.from(allExercisesMap.values()).filter(ex => !activeIdsToday.has(ex.id));

  const allRoutinesList = Object.values(routineConfig) as Routine[];
  const activeRoutinesList = allRoutinesList.filter(r => !r.archived);
  const archivedRoutinesList = allRoutinesList.filter(r => Boolean(r.archived));

  const allKnownGroups = getAllKnownGroups(allRoutinesList);
  const activeGroupSections = groupRoutinesBySet(activeRoutinesList);
  const archivedGroupSections = groupRoutinesBySet(archivedRoutinesList);

  const effectiveActiveFilter =
    activeGroupFilter !== 'ALL' && activeGroupSections.some(s => s.key === activeGroupFilter)
      ? activeGroupFilter
      : 'ALL';
  const filteredActiveSections =
    effectiveActiveFilter === 'ALL'
      ? activeGroupSections
      : activeGroupSections.filter(s => s.key === effectiveActiveFilter);
  const filteredActiveRoutines = filteredActiveSections.flatMap(s => s.routines);
  const showActiveGroupUI =
    activeGroupSections.length > 1 ||
    (activeGroupSections.length === 1 && activeGroupSections[0].key !== '__ungrouped__');

  const validSelectedExportGroups = selectedExportGroups.filter(k =>
    activeGroupSections.some(s => s.key === k)
  );
  const validSelectedExportLabels = activeGroupSections
    .filter(s => validSelectedExportGroups.includes(s.key))
    .map(s => s.label);

  const validSelectedArchivedExportGroups = selectedArchivedExportGroups.filter(k =>
    archivedGroupSections.some(s => s.key === k)
  );
  const validSelectedArchivedExportLabels = archivedGroupSections
    .filter(s => validSelectedArchivedExportGroups.includes(s.key))
    .map(s => s.label);

  return (
    <div className="max-w-[600px] mx-auto pb-24 px-4 pt-5">
      {currentView === 'home' ? (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <header className="flex justify-between items-end mb-8 pt-2">
            <div>
              <h1 className="text-3xl font-black tracking-tight bg-gradient-to-br from-white via-gray-200 to-gray-500 bg-clip-text text-transparent mb-1">
                Gym Tracker
              </h1>
              <div className="text-xs font-semibold text-emerald-400/80 tracking-widest uppercase">Version 13.1</div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setIsMasterManagerOpen(true)}
                className="p-3 bg-slate-900 border border-white/10 rounded-xl hover:bg-white/5 transition-colors shadow-sm cursor-pointer"
                title="Maestro de Ejercicios"
              >
                <BookOpen className="w-5 h-5 text-gray-400" />
              </button>
              <button 
                onClick={openExportModal}
                className="p-3 bg-slate-900 border border-white/10 rounded-xl hover:bg-white/5 transition-colors shadow-sm cursor-pointer"
                title="Configuración y Backups"
              >
                <Settings className="w-5 h-5 text-gray-400" />
              </button>
            </div>
          </header>

          {todayRoutineObj ? (
             todayHasFinishedMetrics ? (
                <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/30 p-6 rounded-3xl mb-10 flex flex-col items-center text-center shadow-2xl relative overflow-hidden">
                   <div className="absolute inset-0 bg-[linear-gradient(to_right,#34d39911_1px,transparent_1px),linear-gradient(to_bottom,#34d39911_1px,transparent_1px)] bg-[size:14px_24px] pointer-events-none"></div>
                   <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mb-4 z-10">
                      <CheckCircle className="w-8 h-8 text-emerald-400" />
                   </div>
                   <h2 className="text-emerald-400 text-xl font-black mb-1 z-10">¡Entrenamiento de Hoy Finalizado!</h2>
                   <p className="text-gray-300 font-medium mb-6 z-10">{todayRoutineObj.title}</p>
                   <button 
                      onClick={() => {
                         setCurrentDate(new Date());
                         setCurrentView('workout');
                      }}
                      className="w-full py-3.5 bg-black/60 backdrop-blur-md text-emerald-400 border border-emerald-400/30 font-bold rounded-xl hover:bg-emerald-400/10 transition-colors z-10"
                   >
                      Ver / Editar Registro
                   </button>
                </div>
             ) : (
                <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 p-1 rounded-3xl mb-10 shadow-[0_0_40px_rgba(52,211,153,0.3)]">
                   <div className="bg-slate-900/90 rounded-[22px] p-6 backdrop-blur-xl relative overflow-hidden">
                       <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full blur-3xl"></div>
                       <h2 className="text-emerald-400 font-bold mb-2 flex items-center gap-2">
                           <TimerIcon className="w-5 h-5" /> Entrenamiento en curso
                       </h2>
                       <p className="text-white text-2xl font-black mb-6">{todayRoutineObj.title}</p>
                       <button 
                          onClick={() => {
                             setCurrentDate(new Date());
                             setCurrentView('workout');
                          }}
                          className="w-full py-4 bg-emerald-400 text-black font-black text-lg rounded-xl shadow-lg hover:bg-emerald-300 transition-colors"
                       >
                          Continuar Entrenamiento
                       </button>
                   </div>
                </div>
             )
          ) : (
             <div className="mb-10 pl-2 border-l-4 border-emerald-400/50">
                <h2 className="text-2xl font-bold text-white mb-1 tracking-tight">¿Qué entrenamos hoy?</h2>
                <p className="text-gray-400 text-sm">Selecciona una rutina para comenzar.</p>
             </div>
          )}

          <div className="space-y-5">
             <div className="flex items-center justify-between mb-4">
                 <h3 className="text-lg font-bold text-gray-300">Tus Rutinas</h3>
                 <div className="flex gap-2">
                     {activeRoutinesList.length > 0 && (
                       <button
                         onClick={() => {
                           const next = !isSelectingToArchive;
                           setIsSelectingToArchive(next);
                           setSelectedForArchive([]);
                           if (next) setIsReorderingRoutines(false);
                         }}
                         className={`p-2 rounded-xl transition-colors cursor-pointer ${isSelectingToArchive ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
                         title={isSelectingToArchive ? "Cancelar selección" : "Archivar rutinas"}
                       >
                         <Archive className="w-5 h-5" />
                       </button>
                     )}
                     {activeRoutinesList.length > 1 && (
                       <button 
                         onClick={() => {
                           const next = !isReorderingRoutines;
                           setIsReorderingRoutines(next);
                           if (next) {
                             setIsSelectingToArchive(false);
                             setSelectedForArchive([]);
                           }
                         }}
                         className={`p-2 rounded-xl transition-colors cursor-pointer ${isReorderingRoutines ? 'bg-emerald-400/20 text-emerald-400' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
                         title={isReorderingRoutines ? "Guardar Orden" : "Ordenar Rutinas"}
                       >
                         {isReorderingRoutines ? <Lock className="w-5 h-5" /> : <ArrowUpDown className="w-5 h-5" />}
                       </button>
                     )}
                     <button 
                       onClick={createNewRoutineFromHome}
                       className="text-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/20 p-2 rounded-xl transition-colors cursor-pointer"
                       title="Nueva Rutina"
                     >
                       <Plus className="w-5 h-5" />
                     </button>
                 </div>
             </div>

             {showActiveGroupUI && !isReorderingRoutines && activeRoutinesList.length > 0 && (
               <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                 <button
                   type="button"
                   onClick={() => setActiveGroupFilter('ALL')}
                   className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                     effectiveActiveFilter === 'ALL'
                       ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                       : 'bg-slate-900/80 border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                   }`}
                 >
                   Todos ({activeRoutinesList.length})
                 </button>
                 {activeGroupSections.map((section) => {
                   const isSelectedTab = effectiveActiveFilter === section.key;
                   return (
                     <button
                       key={section.key}
                       type="button"
                       onClick={() => setActiveGroupFilter(section.key)}
                       className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                         isSelectedTab
                           ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                           : 'bg-slate-900/80 border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                       }`}
                     >
                       {section.label} ({section.routines.length})
                     </button>
                   );
                 })}
               </div>
             )}

             {isSelectingToArchive && activeRoutinesList.length > 0 && (
               <div className="bg-amber-500/10 border border-amber-400/30 rounded-2xl p-4 space-y-3">
                 <div className="flex items-center justify-between gap-2">
                   <div>
                     <div className="text-sm font-bold text-amber-300">
                       Seleccioná las rutinas a archivar
                     </div>
                     <div className="text-xs text-gray-400">
                       {selectedForArchive.length === 0
                         ? 'Tocá un Set completo o elegí tarjetas individuales'
                         : `${selectedForArchive.length} ${selectedForArchive.length === 1 ? 'rutina seleccionada' : 'rutinas seleccionadas'}`}
                     </div>
                   </div>
                   <button
                     onClick={() => {
                       const visibleIds = filteredActiveRoutines.map(r => r.id);
                       const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedForArchive.includes(id));
                       if (allVisibleSelected) {
                         setSelectedForArchive(prev => prev.filter(id => !visibleIds.includes(id)));
                       } else {
                         setSelectedForArchive(prev => Array.from(new Set([...prev, ...visibleIds])));
                       }
                     }}
                     className="text-xs font-semibold text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-3 py-1.5 rounded-lg border border-amber-400/20 transition-colors cursor-pointer whitespace-nowrap"
                   >
                     {filteredActiveRoutines.length > 0 && filteredActiveRoutines.every(r => selectedForArchive.includes(r.id))
                       ? 'Ninguna'
                       : 'Todas'}
                   </button>
                 </div>

                 {activeGroupSections.length > 1 && (
                   <div className="space-y-1.5 pt-1 border-t border-amber-400/15">
                     <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/80">
                       Marcar Set completo:
                     </div>
                     <div className="flex flex-wrap gap-1.5">
                       {activeGroupSections.map((section) => {
                         const isGroupSelected =
                           section.routines.length > 0 &&
                           section.routines.every(r => selectedForArchive.includes(r.id));
                         return (
                           <button
                             key={section.key}
                             type="button"
                             onClick={() => toggleArchiveGroup(section.routines)}
                             className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                               isGroupSelected
                                 ? 'bg-amber-400 text-black border-amber-400'
                                 : 'bg-black/40 text-amber-200/90 border-amber-400/30 hover:bg-amber-400/15'
                             }`}
                           >
                             {section.label} ({section.routines.length})
                           </button>
                         );
                       })}
                     </div>
                   </div>
                 )}

                 <div className="flex gap-2">
                   <button
                     onClick={() => {
                       setIsSelectingToArchive(false);
                       setSelectedForArchive([]);
                     }}
                     className="px-4 py-2.5 bg-black/40 text-gray-300 border border-white/10 rounded-xl text-sm font-semibold hover:bg-white/10 transition-colors cursor-pointer"
                   >
                     Cancelar
                   </button>
                   <button
                     disabled={selectedForArchive.length === 0}
                     onClick={() => {
                       const count = selectedForArchive.length;
                       if (window.confirm(`¿Archivar ${count} ${count === 1 ? 'rutina' : 'rutinas'}? Dejarán de verse en la pantalla principal, pero conservarás todo tu historial y podrás restaurarlas cuando quieras.`)) {
                         archiveRoutines(selectedForArchive);
                       }
                     }}
                     className="flex-1 py-2.5 bg-amber-400 text-black font-bold text-sm rounded-xl flex items-center justify-center gap-2 hover:bg-amber-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                   >
                     <Archive className="w-4 h-4" /> Archivar ({selectedForArchive.length})
                   </button>
                 </div>
               </div>
             )}

             {isReorderingRoutines ? (
                 <Reorder.Group 
                    axis="y" 
                    values={activeRoutinesList} 
                    onReorder={(newActiveRoutines) => {
                        const newConfig: RoutineConfig = {};
                        newActiveRoutines.forEach(r => { newConfig[r.id] = r; });
                        archivedRoutinesList.forEach(r => { newConfig[r.id] = r; });
                        setRoutineConfig(newConfig);
                        saveRoutineConfig(newConfig);
                    }} 
                    className="space-y-4"
                 >
                     {activeRoutinesList.map((routine) => (
                         <SortableRoutineItem 
                             key={routine.id} 
                             routine={routine} 
                             onEdit={() => {
                                 setEditingRoutineId(routine.id);
                                 setCurrentView('edit_routine');
                             }}
                             onStart={() => startRoutineToday(routine.id)}
                         />
                     ))}
                 </Reorder.Group>
             ) : isSelectingToArchive ? (
                 <div className="space-y-3">
                     {filteredActiveRoutines.map((routine: Routine) => {
                        const isSelected = selectedForArchive.includes(routine.id);
                        return (
                          <button
                            key={routine.id}
                            type="button"
                            onClick={() => toggleSelectForArchive(routine.id)}
                            className={`w-full text-left rounded-3xl p-5 flex items-center gap-4 border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500/10 border-amber-400/60'
                                : 'bg-slate-900 border-white/5 hover:border-white/15'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-amber-400 border-amber-400 text-black'
                                  : 'border-white/25 bg-black/40 text-transparent'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className={`text-lg font-bold transition-colors mb-0.5 ${isSelected ? 'text-amber-200' : 'text-white'}`}>
                                {routine.title}
                              </h4>
                              <div className="text-sm text-gray-500 tabular-nums">
                                {routine.exercises?.filter(e => e.isActive !== false).length || 0} ejercicios
                                {routine.supersets && Object.keys(routine.supersets).length > 0 && (
                                  <span> · {Object.keys(routine.supersets).length} {Object.keys(routine.supersets).length === 1 ? 'superserie' : 'superseries'}</span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                     })}
                 </div>
             ) : (
                 <div className="space-y-6">
                     {filteredActiveSections.map((section) => (
                       <div key={section.key} className="space-y-3.5">
                         {showActiveGroupUI && (
                           <div className="flex items-center justify-between px-1 pt-1">
                             <div className="flex items-center gap-2">
                               <FolderOpen className="w-4 h-4 text-emerald-400/80" />
                               <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300/90">
                                 {section.label}
                               </span>
                               <span className="text-xs text-gray-500 tabular-nums">
                                 · {section.routines.length} {section.routines.length === 1 ? 'rutina' : 'rutinas'}
                               </span>
                             </div>
                             <button
                               type="button"
                               onClick={() => {
                                 const count = section.routines.length;
                                 if (window.confirm(`¿Archivar todo ${section.label} (${count} ${count === 1 ? 'rutina' : 'rutinas'})? Conservarás todo tu historial y podrás restaurarlo cuando quieras.`)) {
                                   archiveRoutines(section.routines.map(r => r.id));
                                 }
                               }}
                               className="text-xs text-gray-500 hover:text-amber-300 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-amber-400/10 transition-colors cursor-pointer"
                               title={`Archivar todo ${section.label}`}
                             >
                               <Archive className="w-3.5 h-3.5" /> Archivar Set
                             </button>
                           </div>
                         )}

                         <div className="space-y-4">
                           {section.routines.map((routine: Routine) => (
                              <div key={routine.id} className="bg-slate-900 border border-white/5 rounded-3xl p-5 flex flex-col gap-4 hover:border-white/10 transition-colors group">
                                 <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="text-xl font-bold text-white group-hover:text-emerald-400 transition-colors mb-1">{routine.title}</h4>
                                        <div className="text-sm text-gray-500 tabular-nums">
                                          {routine.exercises?.filter(e => e.isActive !== false).length || 0} ejercicios
                                          {routine.supersets && Object.keys(routine.supersets).length > 0 && (
                                            <span> · {Object.keys(routine.supersets).length} {Object.keys(routine.supersets).length === 1 ? 'superserie' : 'superseries'}</span>
                                          )}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => {
                                            setEditingRoutineId(routine.id);
                                            setCurrentView('edit_routine');
                                        }}
                                        className="bg-black/40 text-gray-400 hover:text-white p-2.5 rounded-xl border border-white/5 hover:border-white/20 transition-all cursor-pointer"
                                        title="Editar Plantilla"
                                    >
                                        <PenLine className="w-4 h-4" />
                                    </button>
                                 </div>
                                 
                                 <div className="flex gap-2">
                                    <button 
                                       onClick={() => startRoutineToday(routine.id)}
                                       className="flex-1 py-3 bg-white/5 text-emerald-400 border border-emerald-400/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-400/10 transition-colors"
                                    >
                                       Entrenar Hoy
                                    </button>
                                    <button 
                                       onClick={() => openHistoryModal(routine)}
                                       className="px-4 py-3 bg-black/40 text-gray-300 border border-white/5 rounded-xl font-semibold flex items-center justify-center hover:bg-white/10 transition-colors"
                                       title="Historial de esta rutina"
                                    >
                                       <History className="w-5 h-5" />
                                    </button>
                                 </div>
                              </div>
                           ))}
                         </div>
                       </div>
                     ))}
                 </div>
             )}
             
             {activeRoutinesList.length === 0 && (
                 <div className="text-center py-12 px-4 bg-slate-900/50 border border-dashed border-white/10 rounded-3xl">
                     <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                         {archivedRoutinesList.length > 0 ? (
                           <Archive className="w-8 h-8 text-amber-400/70" />
                         ) : (
                           <PenLine className="w-8 h-8 text-gray-500" />
                         )}
                     </div>
                     <h3 className="text-lg font-bold text-gray-300 mb-2">
                       {archivedRoutinesList.length > 0 ? 'No tenés rutinas activas' : 'No tenés rutinas'}
                     </h3>
                     <p className="text-sm text-gray-500 mb-6">
                       {archivedRoutinesList.length > 0
                         ? 'Todas tus rutinas están archivadas abajo. Podés restaurar alguna o crear una nueva.'
                         : 'Creá tu primera plantilla de ejercicios para empezar a registrar.'}
                     </p>
                     <button 
                         onClick={createNewRoutineFromHome}
                         className="px-6 py-3 bg-emerald-400 text-black font-bold rounded-xl shadow-lg hover:bg-emerald-300 transition-colors"
                     >
                         {archivedRoutinesList.length > 0 ? 'Crear Nueva Rutina' : 'Crear Primera Rutina'}
                     </button>
                 </div>
             )}

             {archivedRoutinesList.length > 0 && (
               <div className="pt-4">
                 <button
                   type="button"
                   onClick={() => setIsArchivedOpen(!isArchivedOpen)}
                   className="w-full bg-slate-900/60 border border-white/10 hover:border-white/20 rounded-2xl px-4 py-3.5 flex items-center justify-between transition-colors cursor-pointer"
                 >
                   <div className="flex items-center gap-2.5 text-sm font-semibold text-gray-300">
                     <Archive className="w-4 h-4 text-amber-400/80" />
                     <span>Rutinas archivadas</span>
                     <span className="text-xs font-bold text-amber-300/90 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md tabular-nums">
                       {archivedRoutinesList.length}
                     </span>
                   </div>
                   {isArchivedOpen ? (
                     <ChevronUp className="w-4 h-4 text-gray-400" />
                   ) : (
                     <ChevronDown className="w-4 h-4 text-gray-400" />
                   )}
                 </button>

                 {isArchivedOpen && (
                   <div className="mt-3 space-y-4">
                     {archivedGroupSections.map((section) => (
                       <div key={section.key} className="space-y-2.5">
                         <div className="flex items-center justify-between px-1">
                           <div className="flex items-center gap-2">
                             <FolderOpen className="w-3.5 h-3.5 text-amber-400/80" />
                             <span className="text-xs font-bold uppercase tracking-wider text-amber-300/80">
                               {section.label}
                             </span>
                             <span className="text-xs text-gray-500 tabular-nums">
                               ({section.routines.length})
                             </span>
                           </div>
                           {section.routines.length > 1 && (
                             <button
                               type="button"
                               onClick={() => unarchiveRoutines(section.routines.map(r => r.id))}
                               className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                             >
                               <ArchiveRestore className="w-3.5 h-3.5" /> Restaurar {section.label}
                             </button>
                           )}
                         </div>

                         <div className="space-y-2.5">
                           {section.routines.map((routine: Routine) => (
                             <div
                               key={routine.id}
                               className="bg-slate-900/50 border border-white/5 rounded-2xl p-4 flex flex-col gap-3"
                             >
                               <div>
                                 <h4 className="text-base font-bold text-gray-200 mb-0.5">{routine.title}</h4>
                                 <div className="text-xs text-gray-500 tabular-nums">
                                   {routine.exercises?.filter(e => e.isActive !== false).length || 0} ejercicios
                                   {routine.supersets && Object.keys(routine.supersets).length > 0 && (
                                     <span> · {Object.keys(routine.supersets).length} {Object.keys(routine.supersets).length === 1 ? 'superserie' : 'superseries'}</span>
                                   )}
                                 </div>
                               </div>

                               <div className="flex gap-2">
                                 <button
                                   type="button"
                                   onClick={() => unarchiveRoutine(routine.id)}
                                   className="flex-1 py-2.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                                 >
                                   <ArchiveRestore className="w-4 h-4" /> Restaurar
                                 </button>
                                 <button
                                   type="button"
                                   onClick={() => openHistoryModal(routine)}
                                   className="px-4 py-2.5 bg-black/40 text-gray-300 border border-white/10 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-white/10 transition-colors cursor-pointer"
                                   title="Ver historial de esta rutina"
                                 >
                                   <History className="w-4 h-4" /> Historial
                                 </button>
                               </div>
                             </div>
                           ))}
                         </div>
                       </div>
                     ))}
                   </div>
                 )}
               </div>
             )}
          </div>

          <div className="mt-12 text-center pb-8 border-t border-white/10 pt-8">
             <button
                onClick={() => setCurrentView('calendar')}
                className="text-gray-400 hover:text-white transition-colors flex items-center justify-center gap-2 mx-auto bg-black/30 py-3 px-6 rounded-2xl border border-white/5 cursor-pointer"
             >
                <Calendar className="w-4 h-4"/> Ver Calendario / Días pasados
             </button>
          </div>
        </div>
      ) : currentView === 'calendar' ? (
          <CalendarView 
              initialDate={currentDate}
              onSelectDate={(date) => {
                  setCurrentDate(date);
                  setCurrentView('workout');
              }}
              onClose={() => setCurrentView('home')}
          />
      ) : currentView === 'edit_routine' && editingRoutineId ? (
          <EditRoutineView 
              routine={routineConfig[editingRoutineId]}
              exerciseBank={Array.from(allExercisesMap.values())}
              availableGroups={allKnownGroups}
              onRenameExercise={(exId, newName) => renameExerciseGlobally(exId, newName)}
              onUpdate={(updated) => {
                 const oldRoutine = routineConfig[updated.id];
                 const notesChanged = new Map<string, string>();
                 
                 if (oldRoutine) {
                     updated.exercises.forEach(newEx => {
                         const oldEx = oldRoutine.exercises.find(e => e.id === newEx.id);
                         if (oldEx && oldEx.notes !== newEx.notes) {
                             notesChanged.set(newEx.id, newEx.notes);
                         } else if (!oldEx && newEx.notes) {
                             // It's a newly added exercise that has notes
                             notesChanged.set(newEx.id, newEx.notes);
                         }
                     });
                 }

                 let newConf = {...routineConfig, [updated.id]: updated};

                 if (notesChanged.size > 0) {
                     // Update the master dictionary
                     notesChanged.forEach((note, exId) => {
                         const exName = updated.exercises.find(e => e.id === exId)?.name || '';
                         updateMasterExerciseNote(exId, exName, note);
                     });
                     
                     // Sync to other routines
                     Object.keys(newConf).forEach(rId => {
                         if (rId !== updated.id) {
                             const r = newConf[rId];
                             let modified = false;
                             const syncedExercises = r.exercises.map(ex => {
                                 if (notesChanged.has(ex.id)) {
                                     modified = true;
                                     return { ...ex, notes: notesChanged.get(ex.id)! };
                                 }
                                 return ex;
                             });
                             if (modified) {
                                 newConf[rId] = { ...r, exercises: syncedExercises };
                             }
                         }
                     });
                 }

                 setRoutineConfig(newConf);
                 saveRoutineConfig(newConf);
              }}
              onClose={() => {
                  if (editingRoutineId) {
                      const r = routineConfig[editingRoutineId];
                      if (r && r.title === 'Nueva Rutina' && (!r.exercises || r.exercises.length === 0)) {
                          const newConf = { ...routineConfig };
                          delete newConf[editingRoutineId];
                          setRoutineConfig(newConf);
                          saveRoutineConfig(newConf);
                      }
                  }
                  setCurrentView('home');
                  setEditingRoutineId(null);
              }}
              onArchive={() => {
                  archiveRoutines([editingRoutineId]);
                  setCurrentView('home');
                  setEditingRoutineId(null);
              }}
              onDelete={() => {
                 const newConf = {...routineConfig};
                 delete newConf[editingRoutineId];
                 setRoutineConfig(newConf);
                 saveRoutineConfig(newConf);
                 
                 // if deleted routine was today's routine, unlink it
                 const tLog = getDayLog(currentDate);
                 if (tLog.routineId === editingRoutineId) {
                     const newLog = { ...tLog };
                     delete newLog.routineId;
                     setDayLog(newLog);
                     saveDayLog(currentDate, newLog);
                 }

                 setCurrentView('home');
                 setEditingRoutineId(null);
              }}
          />
      ) : (
        <>
          <header className="flex justify-between items-center mb-6">
            <button 
              onClick={() => {
                if (!currentLogHasData) {
                    unlinkRoutineFromDay();
                }
                setCurrentView('home');
              }}
              className="flex items-center gap-2 text-gray-400 hover:text-emerald-400 transition-colors"
            >
              <Home className="w-5 h-5" /> <span className="text-sm font-semibold">Menú</span>
            </button>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              Gym Tracker
            </h1>
          </header>

          <div className="flex items-center gap-3 mb-6 bg-slate-900/70 p-3 rounded-2xl backdrop-blur-md border border-white/10">
        <button tabIndex={-1} onClick={() => changeDate(-1)} className="p-2 text-emerald-400 hover:bg-white/5 rounded-lg"><ChevronLeft /></button>
        <div className="flex-grow flex flex-col items-center justify-center">
             <div className="text-center font-semibold text-base sm:text-lg">{dateStr}</div>
             {!isToday && (
                <button 
                  onClick={() => setCurrentDate(new Date())}
                  className="text-xs text-emerald-400 mb-[-5px] mt-1 flex items-center gap-1 hover:text-emerald-300"
                >
                  <Home className="w-3 h-3" /> Ir a hoy
                </button>
             )}
        </div>
        <button 
          tabIndex={-1} 
          onClick={() => changeDate(1)} 
          disabled={isToday}
          className={`p-2 rounded-lg ${isToday ? 'text-gray-600 cursor-not-allowed opacity-50' : 'text-emerald-400 hover:bg-white/5'}`}
        >
          <ChevronRight />
        </button>
      </div>

        {Object.keys(routineConfig).length > 0 && !activeRoutineId ? (
            <div className="text-center py-10">
              <h2 className="text-xl font-bold mb-6 text-emerald-400">¿Qué rutina vas a hacer este día?</h2>
              {activeRoutinesList.length > 0 ? (
                <div className="space-y-5 px-4 text-left">
                  {activeGroupSections.map((section) => (
                    <div key={section.key} className="space-y-2.5">
                      {showActiveGroupUI && (
                        <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-300/80 px-1 flex items-center gap-1.5">
                          <FolderOpen className="w-3.5 h-3.5" /> {section.label}
                        </div>
                      )}
                      {section.routines.map((routine: Routine) => (
                        <div key={routine.id} className="flex gap-2">
                          <button 
                            onClick={() => selectRoutineForDay(routine.id)}
                            className="flex-grow py-4 px-5 bg-black/40 border border-white/10 rounded-2xl flex items-center justify-between gap-3 hover:bg-white/5 hover:border-emerald-400/50 transition-colors cursor-pointer"
                           >
                            <div className="text-base font-semibold text-gray-200 text-left">{routine.title}</div>
                            <div className="text-xs text-gray-500 whitespace-nowrap tabular-nums">{routine.exercises?.filter(e => e.isActive !== false).length || 0} ej.</div>
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400 px-6">
                  Todas tus rutinas están archivadas. Volvé al Menú para restaurar alguna o crear una nueva.
                </p>
              )}
            </div>
      ) : (
        <>
          <div className="flex flex-col mb-6">
            <div className="flex flex-col gap-1 w-full mb-2">
              <div className="flex justify-between items-start w-full">
                <div className="text-xl font-bold text-emerald-400 flex flex-wrap items-center gap-2">
                    <span>{currentDayRoutine?.title}</span>
                </div>
                <div className="flex gap-1 ml-auto">
                  <button 
                    onClick={() => openHistoryModal(currentDayRoutine)}
                    className="p-2 bg-emerald-400/10 text-emerald-400 rounded-lg hover:bg-emerald-400/20 transition-colors"
                    title="Ver Historial de Rutina"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  {!currentLogHasData && (
                      <button 
                        onClick={unlinkRoutineFromDay}
                        className="text-xs font-semibold text-orange-400 bg-orange-400/10 px-3 py-2 rounded-lg hover:bg-orange-400/20 whitespace-nowrap transition-colors"
                      >
                        Cambiar
                      </button>
                  )}
                </div>
              </div>
              {lastDayMetrics && (
                  <div className="text-xs font-medium text-emerald-500/70 italic">
                      Últ. vez ({lastDayMetrics.date.split('-').reverse().join('/')})
                      {lastDayMetrics.duration ? ` | ${lastDayMetrics.duration}` : ''}
                      {lastDayMetrics.calories ? ` | ${lastDayMetrics.calories} kcal` : ''}
                      {(lastDayMetrics.avgHeartRate || lastDayMetrics.maxHeartRate) ? ` | ${lastDayMetrics.avgHeartRate || '-'}-${lastDayMetrics.maxHeartRate || '-'} lpm` : ''}
                  </div>
              )}
            </div>
          </div>

          <div className="mb-5 relative">
            <PenLine className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
            <textarea
              value={dayLog._day_note_ || ''}
              onChange={handleDayNoteChange}
          placeholder="Observaciones generales para el día de entrenamiento..."
          rows={2}
          className="w-full bg-black/40 border border-white/20 rounded-lg text-white text-sm py-2.5 pr-3 pl-9 resize-y focus:outline-none focus:border-emerald-400"
        />
      </div>

      <div className="space-y-5">
        {activeExercises.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
            <div className="text-5xl mb-4 opacity-50">🏋️</div>
            <p className="text-lg">No hay ejercicios programados para hoy.</p>
          </div>
        ) : (
          groupExercisesIntoBlocks(activeExercises, currentDayRoutine?.supersets).map((block) =>
            block.type === 'superset' ? (
              <BiserieCard
                key={`biserie_${block.superset.id}`}
                superset={block.superset}
                exercises={block.exercises}
                dayLog={dayLog}
                currentDate={currentDate}
                onUpdateLog={updateExerciseLog}
                onToggleSet={toggleSetDone}
                onUpdateWarmup={updateWarmupLog}
                onToggleWarmup={toggleWarmupDone}
                onUpdateNote={updateSessionNote}
                onUpdateTarget={(exId, targetWeight, targetReps) =>
                  updateExerciseTarget(activeRoutineId, exId, targetWeight, targetReps)
                }
              />
            ) : (
              <ExerciseCard
                key={block.exercise.id}
                exercise={block.exercise}
                dayLog={dayLog[block.exercise.id] || {}}
                currentDate={currentDate}
                isEditMode={false}
                onUpdateLog={(setIdx, field, val) => updateExerciseLog(block.exercise.id, setIdx, field, val)}
                onToggleSet={(setIdx) => toggleSetDone(block.exercise.id, setIdx)}
                onUpdateWarmup={(wIdx, field, val) => updateWarmupLog(block.exercise.id, wIdx, field, val)}
                onToggleWarmup={(wIdx) => toggleWarmupDone(block.exercise.id, wIdx)}
                onUpdateNote={(note) => updateSessionNote(block.exercise.id, note)}
                onUpdateTarget={
                  activeRoutineId !== 'historic_imported'
                    ? (targetWeight, targetReps) =>
                        updateExerciseTarget(activeRoutineId, block.exercise.id, targetWeight, targetReps)
                    : undefined
                }
                onMoveUp={() => {}}
                onMoveDown={() => {}}
                canMoveUp={false}
                canMoveDown={false}
                onDeactivate={() => {}}
                onChangeSets={() => {}}
                onUpdateExerciseNotes={() => {}}
              />
            )
          )
        )}
      </div>

      <div className="mt-8 bg-slate-900/70 rounded-2xl p-5 border border-white/10 backdrop-blur-md">
        <h3 className="text-lg font-semibold mb-4 text-emerald-400">Resumen del Entrenamiento</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Calorías (kcal)</label>
            <input 
              type="number" 
              value={dayLog.calories || ''}
              onChange={(e) => handleDayMetricChange('calories', e.target.value)}
              placeholder="Ej: 953"
              className="w-full bg-black/40 border border-white/20 rounded-lg text-white text-sm py-2 px-3 focus:outline-none focus:border-emerald-400"
            />
            {lastDayMetrics?.calories && (
              <div className="text-right text-xs text-gray-500 mt-1 flex justify-end items-center gap-1" title={`Anterior: ${lastDayMetrics.date}`}>
                <History className="w-3 h-3" /> {lastDayMetrics.calories}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Duración (HH:MM:SS)</label>
            <input 
              type="text" 
              value={dayLog.duration || ''}
              onChange={(e) => handleDayMetricChange('duration', e.target.value)}
              placeholder="Ej: 01:20:20"
              className="w-full bg-black/40 border border-white/20 rounded-lg text-white text-sm py-2 px-3 focus:outline-none focus:border-emerald-400"
            />
            {lastDayMetrics?.duration && (
              <div className="text-right text-xs text-gray-500 mt-1 flex justify-end items-center gap-1" title={`Anterior: ${lastDayMetrics.date}`}>
                <History className="w-3 h-3" /> {lastDayMetrics.duration}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">FC Promedio (ppm)</label>
            <input 
              type="number" 
              value={dayLog.avgHeartRate || ''}
              onChange={(e) => handleDayMetricChange('avgHeartRate', e.target.value)}
              placeholder="Ej: 117"
              className="w-full bg-black/40 border border-white/20 rounded-lg text-white text-sm py-2 px-3 focus:outline-none focus:border-emerald-400"
            />
            {lastDayMetrics?.avgHeartRate && (
              <div className="text-right text-xs text-gray-500 mt-1 flex justify-end items-center gap-1" title={`Anterior: ${lastDayMetrics.date}`}>
                <History className="w-3 h-3" /> {lastDayMetrics.avgHeartRate}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">FC Máxima (ppm)</label>
            <input 
              type="number" 
              value={dayLog.maxHeartRate || ''}
              onChange={(e) => handleDayMetricChange('maxHeartRate', e.target.value)}
              placeholder="Ej: 152"
              className="w-full bg-black/40 border border-white/20 rounded-lg text-white text-sm py-2 px-3 focus:outline-none focus:border-emerald-400"
            />
            {lastDayMetrics?.maxHeartRate && (
              <div className="text-right text-xs text-gray-500 mt-1 flex justify-end items-center gap-1" title={`Anterior: ${lastDayMetrics.date}`}>
                <History className="w-3 h-3" /> {lastDayMetrics.maxHeartRate}
              </div>
            )}
          </div>
        </div>
      </div>
        </>
      )}
        </>
      )}

      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3">
        <button 
          tabIndex={-1}
          onClick={() => setIsTimerOpen(!isTimerOpen)}
          className="w-14 h-14 rounded-full bg-gray-300 text-black flex items-center justify-center shadow-lg hover:scale-95 transition-transform"
        >
          <TimerIcon className="w-6 h-6" />
        </button>
      </div>

      {isMasterManagerOpen && (
        <MasterManagerModal
          masterDict={getMasterExercises()}
          routineConfig={routineConfig}
          onClose={() => setIsMasterManagerOpen(false)}
          onDelete={(id) => {
            deleteMasterExercise(id);
            setRefreshTrigger(prev => prev + 1);
          }}
          onUpdate={(id, name, notes) => {
            renameExerciseGlobally(id, name, notes);
            setRefreshTrigger(prev => prev + 1);
          }}
        />
      )}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-white/10 p-6 rounded-2xl w-full max-w-sm relative my-auto max-h-[90vh] overflow-y-auto flex flex-col">
            <button 
              onClick={closeExportModal}
              className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-bold mb-4">Exportar / Restaurar</h2>
            <p className="text-sm text-gray-400 mb-4">
              Seleccioná qué datos y en qué formato querés guardar tu respaldo.
            </p>

            <div className="mb-6 space-y-3">
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input type="radio" name="exportRange" checked={exportRangeType === '30_days'} onChange={() => setExportRangeType('30_days')} className="accent-emerald-400" />
                  Últimos 30 días
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input type="radio" name="exportRange" checked={exportRangeType === 'all'} onChange={() => setExportRangeType('all')} className="accent-emerald-400" />
                  Todos los registros
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input type="radio" name="exportRange" checked={exportRangeType === 'custom'} onChange={() => setExportRangeType('custom')} className="accent-emerald-400" />
                  Rango personalizado
                </label>
              </div>

              {exportRangeType === 'custom' && (
                <div className="flex gap-3 mt-2">
                  <div className="flex-1">
                    <label className="block text-xs text-gray-500 mb-1">Desde</label>
                    <input type="date" value={exportStartDate} onChange={(e) => setExportStartDate(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 px-2 text-sm text-white focus:outline-none focus:border-emerald-400/50" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-gray-500 mb-1">Hasta</label>
                    <input type="date" value={exportEndDate} onChange={(e) => setExportEndDate(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 px-2 text-sm text-white focus:outline-none focus:border-emerald-400/50" />
                  </div>
                </div>
              )}
            </div>

            {showActiveGroupUI && (
              <div className="mb-5 bg-black/30 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-300/90 flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5" /> Filtrar por Set
                  </span>
                  <span className="text-[11px] text-gray-400">
                    {validSelectedExportLabels.length > 0
                      ? validSelectedExportLabels.join(', ')
                      : 'Todos'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedExportGroups([])}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      validSelectedExportGroups.length === 0
                        ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    Todos
                  </button>
                  {activeGroupSections.map((section) => {
                    const isPicked = validSelectedExportGroups.includes(section.key);
                    return (
                      <button
                        key={section.key}
                        type="button"
                        onClick={() => toggleExportGroup(section.key)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          isPicked
                            ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                        }`}
                      >
                        {section.label} ({section.routines.length})
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-gray-500">
                  Aplica al Pack NotebookLM, Reportes, Plantillas y CSV. El respaldo JSON siempre guarda todo completo.
                </p>
              </div>
            )}

            <div className="space-y-4">
              <div className="bg-cyan-500/10 border border-cyan-400/30 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span className="font-bold text-white text-sm">NotebookLM / Drive (Todo en Uno .txt)</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Un solo archivo limpio con Plantillas + Rendimiento + Maestro de Ejercicios
                  {validSelectedExportLabels.length > 0 ? ` (${validSelectedExportLabels.join(', ')})` : ''}. Ideal para enviar directo a Google Drive y usar como fuente en NotebookLM.
                </p>
                <div className="flex gap-2 pt-0.5">
                  <button onClick={() => executeExport('notebooklm', 'share')} className="flex-1 py-2 bg-cyan-400/20 text-cyan-200 border border-cyan-400/40 rounded-lg hover:bg-cyan-400/30 transition text-sm font-semibold">Compartir</button>
                  <button onClick={() => executeExport('notebooklm', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">Rendimiento Diario</span>
                  <span className="text-xs text-gray-400 ml-auto">
                    {validSelectedExportLabels.length > 0 ? validSelectedExportLabels.join(', ') : 'Entrenamientos'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="bg-black/25 border border-white/5 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-200">Reporte PDF</span>
                      <span className="text-gray-400">Ideal para leer</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => executeExport('pdf', 'share')} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                      <button onClick={() => executeExport('pdf', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                    </div>
                  </div>

                  <div className="bg-black/25 border border-cyan-500/15 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-200">Texto (.txt)</span>
                      <span className="text-gray-400">Drive / NotebookLM</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => executeExport('txt', 'share')} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                      <button onClick={() => executeExport('txt', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                    </div>
                  </div>

                  <div className="bg-black/25 border border-white/5 rounded-lg p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-200">Solo CSV</span>
                      <span className="text-gray-400">Para Excel / Sheets</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => executeExport('csv', 'share')} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                      <button onClick={() => executeExport('csv', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">Solo JSON</span>
                  <span className="text-xs text-gray-400 ml-auto">Respaldo completo</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => executeExport('json', 'share')} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                  <button onClick={() => executeExport('json', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                </div>
              </div>
              
              <div className="pt-6 mt-4 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-lg font-bold">Plantillas de Rutinas</h3>
                  {validSelectedExportLabels.length > 0 && (
                    <span className="text-xs font-semibold text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 px-2 py-0.5 rounded-md">
                      {validSelectedExportLabels.join(', ')}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-400 mb-3">
                  {validSelectedExportLabels.length > 0
                    ? `Exportá las plantillas únicamente para: ${validSelectedExportLabels.join(', ')}.`
                    : 'Exportá un listado limpio con los ejercicios de todas tus rutinas activas.'}
                </p>
                <div className="space-y-2.5">
                  <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Plantillas (PDF)</span>
                      <span className="text-gray-400">Formato visual</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          exportRoutinesPDF(
                            routineConfig,
                            'share',
                            'active',
                            validSelectedExportGroups.length > 0 ? validSelectedExportGroups : undefined
                          );
                          closeExportModal();
                        }}
                        className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold"
                      >
                        Compartir
                      </button>
                      <button
                        onClick={() => {
                          exportRoutinesPDF(
                            routineConfig,
                            'download',
                            'active',
                            validSelectedExportGroups.length > 0 ? validSelectedExportGroups : undefined
                          );
                          closeExportModal();
                        }}
                        className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold"
                      >
                        Descargar
                      </button>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-cyan-500/20 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-200">Plantillas (Texto .txt)</span>
                      <span className="text-gray-400">Drive / NotebookLM</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          exportRoutinesTXT(
                            routineConfig,
                            'share',
                            'active',
                            validSelectedExportGroups.length > 0 ? validSelectedExportGroups : undefined
                          );
                          closeExportModal();
                        }}
                        className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold"
                      >
                        Compartir
                      </button>
                      <button
                        onClick={() => {
                          exportRoutinesTXT(
                            routineConfig,
                            'download',
                            'active',
                            validSelectedExportGroups.length > 0 ? validSelectedExportGroups : undefined
                          );
                          closeExportModal();
                        }}
                        className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold"
                      >
                        Descargar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-4 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-lg font-bold text-amber-300 flex items-center gap-2">
                    <Archive className="w-4 h-4" /> Rutinas Archivadas
                  </h3>
                  <span className="text-xs font-semibold text-amber-300/80 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-md tabular-nums">
                    {archivedRoutinesList.length}
                  </span>
                </div>
                {archivedRoutinesList.length === 0 ? (
                  <p className="text-sm text-gray-500 mb-2">
                    No tenés rutinas archivadas en este momento.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-gray-400">
                      Exportá por separado las plantillas archivadas y sus registros (según el rango elegido arriba).
                    </p>

                    {archivedGroupSections.length > 1 && (
                      <div className="bg-amber-500/5 border border-amber-400/20 rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-amber-300/90">Filtrar Set archivado:</span>
                          <span className="text-gray-400">
                            {validSelectedArchivedExportLabels.length > 0
                              ? validSelectedArchivedExportLabels.join(', ')
                              : 'Todos'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedArchivedExportGroups([])}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              validSelectedArchivedExportGroups.length === 0
                                ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                                : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            Todos
                          </button>
                          {archivedGroupSections.map((section) => {
                            const isPicked = validSelectedArchivedExportGroups.includes(section.key);
                            return (
                              <button
                                key={section.key}
                                type="button"
                                onClick={() => toggleArchivedExportGroup(section.key)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                                  isPicked
                                    ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                                    : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                                }`}
                              >
                                {section.label} ({section.routines.length})
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="bg-amber-500/5 border border-amber-400/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm">Plantillas Archivadas (PDF)</span>
                        {validSelectedArchivedExportLabels.length > 0 && (
                          <span className="text-xs text-amber-300/80 ml-auto">
                            {validSelectedArchivedExportLabels.join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => executeArchivedExport('templates_pdf', 'share')} className="flex-1 py-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg hover:bg-amber-500/30 transition text-sm font-semibold">Compartir</button>
                        <button onClick={() => executeArchivedExport('templates_pdf', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                      </div>
                    </div>

                    <div className="bg-amber-500/5 border border-cyan-500/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-cyan-200 text-sm">Plantillas Archivadas (Texto .txt)</span>
                        <span className="text-xs text-gray-400 ml-auto">
                          {validSelectedArchivedExportLabels.length > 0 ? validSelectedArchivedExportLabels.join(', ') : 'Drive / NotebookLM'}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => executeArchivedExport('templates_txt', 'share')} className="flex-1 py-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg hover:bg-amber-500/30 transition text-sm font-semibold">Compartir</button>
                        <button onClick={() => executeArchivedExport('templates_txt', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                      </div>
                    </div>

                    <div className="bg-amber-500/5 border border-amber-400/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm">Registros Archivadas (PDF)</span>
                        {validSelectedArchivedExportLabels.length > 0 && (
                          <span className="text-xs text-amber-300/80 ml-auto">
                            {validSelectedArchivedExportLabels.join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => executeArchivedExport('logs_pdf', 'share')} className="flex-1 py-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg hover:bg-amber-500/30 transition text-sm font-semibold">Compartir</button>
                        <button onClick={() => executeArchivedExport('logs_pdf', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                      </div>
                    </div>

                    <div className="bg-amber-500/5 border border-cyan-500/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-cyan-200 text-sm">Registros Archivadas (Texto .txt)</span>
                        <span className="text-xs text-gray-400 ml-auto">
                          {validSelectedArchivedExportLabels.length > 0 ? validSelectedArchivedExportLabels.join(', ') : 'Drive / NotebookLM'}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => executeArchivedExport('logs_txt', 'share')} className="flex-1 py-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg hover:bg-amber-500/30 transition text-sm font-semibold">Compartir</button>
                        <button onClick={() => executeArchivedExport('logs_txt', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                      </div>
                    </div>

                    <div className="bg-amber-500/5 border border-amber-400/20 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white text-sm">Registros Archivadas (CSV)</span>
                        {validSelectedArchivedExportLabels.length > 0 && (
                          <span className="text-xs text-amber-300/80 ml-auto">
                            {validSelectedArchivedExportLabels.join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => executeArchivedExport('logs_csv', 'share')} className="flex-1 py-2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg hover:bg-amber-500/30 transition text-sm font-semibold">Compartir</button>
                        <button onClick={() => executeArchivedExport('logs_csv', 'download')} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 mt-4 border-t border-white/10">
                <h3 className="text-lg font-bold mb-2">Maestro de Ejercicios</h3>
                <p className="text-sm text-gray-400 mb-3">
                  Exportá el diccionario con todos tus ejercicios y sus aclaraciones técnicas.
                </p>
                <div className="space-y-2.5 mb-2">
                  <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Maestro (PDF)</span>
                      <span className="text-gray-400">Formato visual</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => { exportMasterDict(routineConfig, 'share'); closeExportModal(); }} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                      <button onClick={() => { exportMasterDict(routineConfig, 'download'); closeExportModal(); }} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-cyan-500/20 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-200">Maestro (Texto .txt)</span>
                      <span className="text-gray-400">Drive / NotebookLM</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => { exportMasterDictTXT(routineConfig, 'share'); closeExportModal(); }} className="flex-1 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition text-sm font-semibold">Compartir</button>
                      <button onClick={() => { exportMasterDictTXT(routineConfig, 'download'); closeExportModal(); }} className="flex-1 py-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-lg hover:bg-blue-500/30 transition text-sm font-semibold">Descargar</button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10">
                 <h3 className="text-sm font-semibold text-gray-300 mb-3 text-center">Restaurar Datos (Importar)</h3>
                 <label className="w-full py-3 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded-xl hover:bg-blue-500/30 transition flex flex-col items-center justify-center cursor-pointer">
                    <span className="font-semibold flex items-center gap-2">
                       <Upload className="w-5 h-5" /> Importar Backup
                    </span>
                    <span className="text-xs text-blue-400/70 mt-1">Soporta .json, .csv o .txt</span>
                    <input 
                      type="file" 
                      accept=".csv,.json,.txt"
                      className="hidden"
                      onChange={handleImport}
                    />
                 </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {routineForHistory && (
         <RoutineHistoryModal 
           routineId={routineForHistory.id}
           routineName={routineForHistory.title}
           routineExercises={routineForHistory.exercises || []}
           onClose={closeHistoryModal}
         />
      )}

      {isTimerOpen && <TimerPanel onClose={() => setIsTimerOpen(false)} />}
    </div>
  );
}
