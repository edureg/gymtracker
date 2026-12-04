import { DropSetEntry, Exercise, SupersetGroup } from '../types';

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

export function formatDateDMY(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
