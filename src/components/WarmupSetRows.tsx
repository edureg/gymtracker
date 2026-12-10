import React from 'react';
import { Check, History } from 'lucide-react';
import { SetData } from '../types';
import { formatDateDMY } from '../utils/routineBlocks';

interface Props {
  count: number;
  warmupNotes?: string;
  hasTime?: boolean;
  warmupsLog?: Record<number, SetData>;
  lastWarmups?: Record<number, SetData>;
  lastSessionDate?: string;
  onUpdateWarmup: (warmupIdx: number, field: string, val: any) => void;
  onToggleWarmup: (warmupIdx: number) => void;
}

export default function WarmupSetRows({
  count,
  warmupNotes,
  hasTime,
  warmupsLog,
  lastWarmups,
  lastSessionDate,
  onUpdateWarmup,
  onToggleWarmup
}: Props) {
  if (count <= 0 && !warmupNotes?.trim()) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {warmupNotes?.trim() && (
        <p className="text-xs text-sky-200/90 leading-relaxed whitespace-pre-line">
          {warmupNotes}
        </p>
      )}

      {count > 0 && (
        <div className="space-y-2.5">
          {Array.from({ length: count }, (_, idx) => {
            const wNum = idx + 1;
            const wLog = warmupsLog?.[wNum] || {};
            const isDone = !!wLog.done;

            let historyText: string | null = null;
            const prev = lastWarmups?.[wNum];
            if (prev) {
              const parts: string[] = [];
              if (prev.weight) parts.push(`${prev.weight} kg`);
              if (prev.reps) parts.push(`${prev.reps} reps`);
              if (prev.time) parts.push(`${prev.time} s`);
              if (parts.length > 0) {
                historyText = parts.join(' · ');
              }
            }

            return (
              <div key={wNum}>
                <div
                  className={`grid gap-2 items-center ${
                    hasTime ? 'grid-cols-[28px_1fr_1fr_1fr_44px]' : 'grid-cols-[28px_1fr_1fr_44px]'
                  }`}
                >
                  <span className="text-xs font-bold text-sky-300 tabular-nums">P{wNum}</span>

                  <div className="relative">
                    <input
                      type="number"
                      placeholder="-"
                      value={wLog.reps ?? ''}
                      onChange={(e) => onUpdateWarmup(wNum, 'reps', e.target.value)}
                      className="w-full min-h-[44px] bg-black/35 border border-sky-400/20 rounded-lg py-2.5 px-2 pr-8 text-center text-white tabular-nums focus:outline-none focus:border-sky-400"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem] text-gray-500 pointer-events-none">
                      Reps
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      type="number"
                      placeholder="-"
                      value={wLog.weight ?? ''}
                      onChange={(e) => onUpdateWarmup(wNum, 'weight', e.target.value)}
                      className="w-full min-h-[44px] bg-black/35 border border-sky-400/20 rounded-lg py-2.5 px-2 pr-7 text-center text-white tabular-nums focus:outline-none focus:border-sky-400"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem] text-gray-500 pointer-events-none">
                      Kg
                    </span>
                  </div>

                  {hasTime && (
                    <div className="relative">
                      <input
                        type="number"
                        placeholder="-"
                        value={wLog.time ?? ''}
                        onChange={(e) => onUpdateWarmup(wNum, 'time', e.target.value)}
                        className="w-full min-h-[44px] bg-black/35 border border-sky-400/20 rounded-lg py-2.5 px-2 pr-7 text-center text-white tabular-nums focus:outline-none focus:border-sky-400"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem] text-gray-500 pointer-events-none">
                        Seg
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onToggleWarmup(wNum)}
                    aria-label={`Marcar precalentamiento ${wNum} completado`}
                    className={`w-11 h-11 rounded-full border-2 flex items-center justify-center transition-all ${
                      isDone
                        ? 'bg-sky-400 border-sky-400 text-black shadow-[0_0_10px_rgba(56,189,248,0.4)]'
                        : 'border-sky-500/40 text-transparent bg-transparent hover:border-sky-400'
                    }`}
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>

                {historyText && (
                  <div
                    className="text-right text-xs text-sky-300/60 mt-1 mr-13 flex justify-end items-center gap-1 tabular-nums"
                    title={lastSessionDate ? `Precalentamiento anterior: ${formatDateDMY(lastSessionDate)}` : undefined}
                  >
                    <History className="w-3 h-3 shrink-0" />
                    <span>{historyText}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
