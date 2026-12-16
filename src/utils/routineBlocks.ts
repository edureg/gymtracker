import { DropSetEntry, Exercise, Routine, SetData, SupersetGroup } from '../types';

export type RoutineBlock =
  | { type: 'single'; exercise: Exercise }
  | { type: 'superset'; superset: SupersetGroup; exercises: Exercise[] };

export function groupExercisesIntoBlocks(
  exercises: Exercise[],
  supersets?: Record<string, SupersetGroup>
): RoutineBlock[] {
  const blocks: RoutineBlock[] = [];
  const supersetBlockMap = new Map<string, { type: 'superset'; superset: SupersetGroup; exercises: Exercise[] }>();

  for (const ex of exercises) {
    if (ex.supersetId) {
      const existingBlock = supersetBlockMap.get(ex.supersetId);
      if (existingBlock) {
        existingBlock.exercises.push(ex);
      } else {
        const meta = supersets?.[ex.supersetId] || {
          id: ex.supersetId,
          name: 'Superserie',
          rounds: ex.sets || 3,
          notes: ''
        };
        const newBlock: { type: 'superset'; superset: SupersetGroup; exercises: Exercise[] } = {
          type: 'superset',
          superset: meta,
          exercises: [ex]
        };
        supersetBlockMap.set(ex.supersetId, newBlock);
        blocks.push(newBlock);
      }
    } else {
      blocks.push({ type: 'single', exercise: ex });
    }
  }

  return blocks;
}

export function formatTargetSummary(ex: Pick<Exercise, 'targetWeight' | 'targetReps'>): string | null {
  const w = ex.targetWeight?.trim();
  const r = ex.targetReps?.trim();
  if (w && r) return `${w} kg · ${r} reps`;
  if (w) return `${w} kg`;
  if (r) return `${r} reps`;
  return null;
}

export function normalizeDropSets(dropSets: number[] | undefined, maxSets: number): number[] {
  if (!Array.isArray(dropSets) || dropSets.length === 0) return [];
  const valid = new Set<number>();
  for (const n of dropSets) {
    const num = Number(n);
    if (Number.isInteger(num) && num >= 1 && num <= maxSets) {
      valid.add(num);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function formatDropSetsSummary(dropSets?: number[]): string | null {
  if (!Array.isArray(dropSets) || dropSets.length === 0) return null;
  const sorted = Array.from(new Set(dropSets.filter(n => Number.isInteger(n) && n >= 1))).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  return sorted.map(n => `S${n}`).join(', ');
}

export function hasRecordedDrops(drops?: DropSetEntry[]): boolean {
  if (!Array.isArray(drops) || drops.length === 0) return false;
  return drops.some(
    d =>
      d &&
      ((d.weight !== undefined && String(d.weight).trim() !== '') ||
        (d.reps !== undefined && String(d.reps).trim() !== ''))
  );
}

export function formatDropsChain(drops?: DropSetEntry[], separator = ' → '): string {
  if (!Array.isArray(drops) || drops.length === 0) return '';
  const parts: string[] = [];
  for (const d of drops) {
    if (!d) continue;
    const w = d.weight !== undefined ? String(d.weight).trim() : '';
    const r = d.reps !== undefined ? String(d.reps).trim() : '';
    if (!w && !r) continue;
    if (r && w) parts.push(`${r}x${w}kg`);
    else if (w) parts.push(`${w}kg`);
    else if (r) parts.push(`${r}reps`);
  }
  return parts.join(separator);
}

export function hasRecordedWarmups(warmups?: Record<number, SetData>): boolean {
  if (!warmups || typeof warmups !== 'object') return false;
  return Object.values(warmups).some(
    entry =>
      entry &&
      typeof entry === 'object' &&
      Boolean(entry.reps || entry.weight || entry.time || entry.done)
  );
}

export function getEffectiveWarmupCount(
  configuredWarmupSets?: number,
  warmupsLog?: Record<number, SetData>
): number {
  const base = Math.max(0, Math.floor(configuredWarmupSets || 0));
  if (!warmupsLog || typeof warmupsLog !== 'object') return base;
  let maxLogged = 0;
  for (const [k, entry] of Object.entries(warmupsLog)) {
    const idx = parseInt(k, 10);
    if (
      !isNaN(idx) &&
      idx > maxLogged &&
      entry &&
      typeof entry === 'object' &&
      (entry.reps || entry.weight || entry.time || entry.done)
    ) {
      maxLogged = idx;
    }
  }
  return Math.max(base, maxLogged);
}

export function formatWarmupSummary(ex: Pick<Exercise, 'warmupSets' | 'warmupNotes'>): string | null {
  const count = Math.max(0, Math.floor(ex.warmupSets || 0));
  if (count > 0) {
    return `${count} ${count === 1 ? 'serie' : 'series'}`;
  }
  if (ex.warmupNotes?.trim()) {
    return 'Sí';
  }
  return null;
}

export function formatDateDMY(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const UNGROUPED_KEY = '__ungrouped__';
export const UNGROUPED_LABEL = 'Sin Set';

export function detectRoutineGroupFromTitle(title: string): string | null {
  const trimmed = (title || '').trim();
  if (!trimmed) return null;

  const explicitSetMatch = trimmed.match(/^set\s+([A-Za-z0-9]+)\b/i);
  if (explicitSetMatch) {
    return `Set ${explicitSetMatch[1].toUpperCase()}`;
  }

  const prefixMatch = trimmed.match(/^([A-Za-z])(?:\d+)?\s*[\)\.\-:]\s*/);
  if (prefixMatch) {
    return `Set ${prefixMatch[1].toUpperCase()}`;
  }

  return null;
}

export function resolveRoutineGroup(routine: Pick<Routine, 'title' | 'group'>): {
  name: string | null;
  key: string;
  label: string;
  isAutoDetected: boolean;
} {
  if (routine.group !== undefined) {
    const trimmed = routine.group.trim();
    if (trimmed) {
      return { name: trimmed, key: trimmed, label: trimmed, isAutoDetected: false };
    }
    return { name: null, key: UNGROUPED_KEY, label: UNGROUPED_LABEL, isAutoDetected: false };
  }

  const detected = detectRoutineGroupFromTitle(routine.title || '');
  if (detected) {
    return { name: detected, key: detected, label: detected, isAutoDetected: true };
  }

  return { name: null, key: UNGROUPED_KEY, label: UNGROUPED_LABEL, isAutoDetected: false };
}

export type RoutineGroupSection = {
  key: string;
  label: string;
  routines: Routine[];
};

export function groupRoutinesBySet(routines: Routine[]): RoutineGroupSection[] {
  const map = new Map<string, RoutineGroupSection>();

  for (const r of routines) {
    const resolved = resolveRoutineGroup(r);
    const existing = map.get(resolved.key);
    if (existing) {
      existing.routines.push(r);
    } else {
      map.set(resolved.key, {
        key: resolved.key,
        label: resolved.label,
        routines: [r]
      });
    }
  }

  const sections = Array.from(map.values());
  const named = sections.filter(s => s.key !== UNGROUPED_KEY);
  const ungrouped = sections.filter(s => s.key === UNGROUPED_KEY);
  return [...named, ...ungrouped];
}

export function getAllKnownGroups(routines: Routine[]): string[] {
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const r of routines) {
    const resolved = resolveRoutineGroup(r);
    if (resolved.name && !seen.has(resolved.name)) {
      seen.add(resolved.name);
      groups.push(resolved.name);
    }
  }
  return groups;
}

export function formatGroupsSlug(groupLabels: string[]): string {
  return groupLabels
    .map(label =>
      label
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
    )
    .filter(Boolean)
    .join('_')
    .slice(0, 48);
}

