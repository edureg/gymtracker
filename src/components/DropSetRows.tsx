import React from 'react';
import { Plus, X } from 'lucide-react';
import { DropSetEntry } from '../types';
import { hasRecordedDrops } from '../utils/routineBlocks';

interface Props {
  drops?: DropSetEntry[];
  isTemplateDropSet: boolean;
  onChangeDrops: (nextDrops: DropSetEntry[] | undefined) => void;
}

export default function DropSetRows({ drops, isTemplateDropSet, onChangeDrops }: Props) {
  const savedDrops = Array.isArray(drops) ? drops : [];
  const hasAnySaved = hasRecordedDrops(savedDrops);

  if (!isTemplateDropSet && !hasAnySaved && savedDrops.length === 0) {
    return null;
  }

  const displayDrops: DropSetEntry[] =
    savedDrops.length > 0 ? savedDrops : [{ reps: '', weight: '' }];

  const updateDropField = (idx: number, field: 'reps' | 'weight', val: string) => {
    const next = displayDrops.map((entry, i) =>
      i === idx ? { ...entry, [field]: val } : { ...entry }
    );
    const anyFilled = hasRecordedDrops(next);
    if (!anyFilled && next.length === 1) {
      onChangeDrops(undefined);
    } else {
      onChangeDrops(next);
    }
  };

  const addDrop = () => {
    onChangeDrops([...displayDrops, { reps: '', weight: '' }]);
  };

  const removeDrop = (idx: number) => {
    if (displayDrops.length <= 1) {
      onChangeDrops(undefined);
      return;
    }
    const next = displayDrops.filter((_, i) => i !== idx);
    onChangeDrops(next.length > 0 ? next : undefined);
  };

  return (
    <div className="mt-2 ml-3 sm:ml-6 pl-3 border-l border-amber-400/40 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
          Drop Set
        </span>
        <button
          type="button"
          onClick={addDrop}
          className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Bajada
        </button>
      </div>

      <div className="space-y-1.5">
        {displayDrops.map((drop, idx) => {
          const canRemove =
            displayDrops.length > 1 ||
            Boolean(String(drop.reps ?? '').trim() || String(drop.weight ?? '').trim());

          return (
            <div
              key={idx}
              className="grid grid-cols-[28px_1fr_1fr_36px] gap-2 items-center"
            >
              <span className="text-xs font-semibold text-amber-300/90 tabular-nums">
                D{idx + 1}
              </span>

              <div className="relative">
                <input
                  type="number"
                  placeholder="-"
                  value={drop.reps ?? ''}
                  onChange={(e) => updateDropField(idx, 'reps', e.target.value)}
                  className="w-full min-h-[40px] bg-black/35 border border-amber-400/20 rounded-lg py-2 px-2 pr-8 text-center text-sm text-white tabular-nums focus:outline-none focus:border-amber-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem] text-gray-500 pointer-events-none">
                  Reps
                </span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  placeholder="-"
                  value={drop.weight ?? ''}
                  onChange={(e) => updateDropField(idx, 'weight', e.target.value)}
                  className="w-full min-h-[40px] bg-black/35 border border-amber-400/20 rounded-lg py-2 px-2 pr-7 text-center text-sm text-white tabular-nums focus:outline-none focus:border-amber-400"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem] text-gray-500 pointer-events-none">
                  Kg
                </span>
              </div>

              <div className="flex items-center justify-center">
                {canRemove ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => removeDrop(idx)}
                    aria-label={`Quitar bajada ${idx + 1}`}
                    title={displayDrops.length > 1 ? 'Quitar esta bajada' : 'Limpiar bajada'}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="w-9 h-9" aria-hidden="true" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
