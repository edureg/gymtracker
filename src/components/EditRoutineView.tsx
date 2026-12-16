import React, { useState } from 'react';
import {
  ChevronLeft,
  Plus,
  Trash2,
  PenLine,
  GripVertical,
  Layers,
  Unlink,
  ArrowUp,
  ArrowDown,
  X,
  Pencil,
  Check,
  Archive,
  FolderOpen
} from 'lucide-react';
import { Routine, Exercise, SupersetGroup } from '../types';
import { RoutineBlock, groupExercisesIntoBlocks, normalizeDropSets, resolveRoutineGroup, UNGROUPED_KEY } from '../utils/routineBlocks';
import AddExerciseModal from './AddExerciseModal';
import { motion, Reorder, useDragControls } from 'motion/react';

interface Props {
  routine: Routine;
  exerciseBank: Exercise[];
  availableGroups?: string[];
  onUpdate: (r: Routine) => void;
  onRenameExercise: (exId: string, newName: string) => string | null;
  onClose: () => void;
  onArchive: () => void;
  onDelete: () => void;
}

interface DropSetSelectorProps {
  sets: number;
  dropSets?: number[];
  prefix: 'S' | 'R';
  onChange: (nextDropSets: number[] | undefined) => void;
}

const DropSetSelector: React.FC<DropSetSelectorProps> = ({ sets, dropSets, prefix, onChange }) => {
  const activeDrops = normalizeDropSets(dropSets, sets);
  const toggle = (setNum: number) => {
    const next = activeDrops.includes(setNum)
      ? activeDrops.filter(n => n !== setNum)
      : normalizeDropSets([...activeDrops, setNum], sets);
    onChange(next.length > 0 ? next : undefined);
  };

  return (
    <div className="pt-1.5 border-t border-white/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-300/90">
            Drop Set
          </span>
          <span className="text-[11px] text-gray-500">
            {activeDrops.length > 0
              ? `(${activeDrops.map(n => `${prefix}${n}`).join(', ')})`
              : '(sin marcar)'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: Math.min(sets, 12) }).map((_, idx) => {
            const setNum = idx + 1;
            const isSelected = activeDrops.includes(setNum);
            return (
              <button
                key={setNum}
                type="button"
                onClick={() => toggle(setNum)}
                title={isSelected ? `Quitar Drop Set de ${prefix}${setNum}` : `Marcar Drop Set en ${prefix}${setNum}`}
                className={`min-w-[34px] h-8 px-2 rounded-md text-xs font-bold tabular-nums border transition-colors ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:text-white hover:border-white/25'
                }`}
              >
                {prefix}{setNum}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface WarmupConfigControlProps {
  warmupSets?: number;
  warmupNotes?: string;
  onChange: (updates: Partial<Exercise>) => void;
}

const WarmupConfigControl: React.FC<WarmupConfigControlProps> = ({ warmupSets, warmupNotes, onChange }) => {
  const count = Math.max(0, Math.floor(warmupSets || 0));

  const setCount = (nextCount: number) => {
    const safe = Math.max(0, Math.min(10, nextCount));
    if (safe === 0) {
      onChange({ warmupSets: undefined, warmupNotes: undefined });
    } else {
      onChange({ warmupSets: safe });
    }
  };

  return (
    <div className="pt-1.5 border-t border-white/5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-300/90">
            Precalentamiento
          </span>
          <span className="text-[11px] text-gray-500">
            {count > 0 ? `(${count} ${count === 1 ? 'serie' : 'series'})` : '(No)'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 bg-black/50 rounded-lg p-1">
          <button
            type="button"
            onClick={() => setCount(count - 1)}
            disabled={count === 0}
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-white disabled:opacity-30 bg-white/5 rounded-md"
          >
            -
          </button>
          <span className={`w-6 text-center font-bold text-xs tabular-nums ${count > 0 ? 'text-sky-300' : 'text-gray-500'}`}>
            {count}
          </span>
          <button
            type="button"
            onClick={() => setCount(count + 1)}
            className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
          >
            +
          </button>
        </div>
      </div>

      {(count > 0 || Boolean(warmupNotes?.trim())) && (
        <textarea
          value={warmupNotes || ''}
          onChange={(e) => onChange({ warmupNotes: e.target.value })}
          rows={2}
          placeholder="Guía de precalentamiento (ej. S1: 30 kg 50% × 8, 45 s | S2: 45-50 kg × 3-5, 1 min)..."
          className="w-full bg-black/35 border border-sky-400/25 rounded-lg py-1.5 px-2.5 text-xs text-sky-100 placeholder:text-gray-500 focus:outline-none focus:border-sky-400 resize-y"
        />
      )}
    </div>
  );
};

interface InlineRenameBoxProps {
  initialName: string;
  onSave: (newName: string) => string | null;
  onCancel: () => void;
}

const InlineRenameBox: React.FC<InlineRenameBoxProps> = ({ initialName, onSave, onCancel }) => {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    const err = onSave(value);
    if (err) {
      setError(err);
    } else {
      onCancel();
    }
  };

  return (
    <div className="w-full bg-black/50 border border-emerald-400/40 rounded-lg p-2.5 space-y-2">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleConfirm();
            if (e.key === 'Escape') onCancel();
          }}
          autoFocus
          placeholder="Nuevo nombre del ejercicio"
          className="flex-1 min-w-0 bg-slate-900 border border-white/20 rounded-lg py-1.5 px-2.5 text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
        />
        <button
          type="button"
          onClick={handleConfirm}
          className="p-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 shrink-0"
          title="Guardar nombre"
        >
          <Check className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg shrink-0"
          title="Cancelar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[11px] text-gray-400">
        Actualiza el nombre en todas las rutinas conservando todo tu historial.
      </p>
      {error && (
        <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-md px-2.5 py-1.5">
          {error}
        </p>
      )}
    </div>
  );
};

interface SortableSingleProps {
  block: { type: 'single'; exercise: Exercise };
  supersetsList: SupersetGroup[];
  onRemove: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Exercise>) => void;
  onRename: (id: string, newName: string) => string | null;
  onMoveToSuperset: (exId: string, supersetId: string) => void;
}

const SortableSingleItem: React.FC<SortableSingleProps> = ({
  block,
  supersetsList,
  onRemove,
  onUpdate,
  onRename,
  onMoveToSuperset
}) => {
  const controls = useDragControls();
  const [isRenaming, setIsRenaming] = useState(false);
  const ex = block.exercise;

  return (
    <Reorder.Item value={block} dragListener={false} dragControls={controls}>
      <div className="bg-slate-900/60 border border-white/10 p-4 rounded-xl flex gap-3 group">
        <div
          onPointerDown={(e) => controls.start(e)}
          className="flex flex-col items-center justify-center cursor-grab active:cursor-grabbing opacity-50 hover:opacity-100 p-2 touch-none min-w-[40px]"
          title="Arrastrar para reordenar"
        >
          <GripVertical className="w-5 h-5 text-gray-400" />
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          {isRenaming ? (
            <InlineRenameBox
              initialName={ex.name}
              onSave={(newName) => onRename(ex.id, newName)}
              onCancel={() => setIsRenaming(false)}
            />
          ) : (
            <div className="flex justify-between items-start gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="text-white font-bold truncate">{ex.name}</h3>
                <button
                  type="button"
                  onClick={() => setIsRenaming(true)}
                  className="text-gray-400 hover:text-emerald-400 p-1 rounded-md hover:bg-emerald-400/10 transition-colors shrink-0"
                  title="Renombrar ejercicio"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={() => onRemove(ex.id)}
                className="text-red-400/60 hover:text-red-400 p-1.5 rounded-lg hover:bg-red-400/10 transition-colors shrink-0"
                title="Quitar ejercicio de esta rutina"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          <input
            type="text"
            value={ex.notes || ''}
            onChange={(e) => onUpdate(ex.id, { notes: e.target.value })}
            placeholder="Notas del ejercicio (ej. en banco scott)..."
            className="w-full bg-black/40 border border-white/10 rounded-lg py-2 px-3 text-sm text-gray-300 focus:outline-none focus:border-emerald-400/50"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={ex.targetWeight || ''}
              onChange={(e) => onUpdate(ex.id, { targetWeight: e.target.value })}
              placeholder="Peso obj. (kg)"
              className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-amber-200 placeholder:text-gray-500 tabular-nums focus:outline-none focus:border-amber-400/50"
            />
            <input
              type="text"
              value={ex.targetReps || ''}
              onChange={(e) => onUpdate(ex.id, { targetReps: e.target.value })}
              placeholder="Reps obj. (ej. 10-12)"
              className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-amber-200 placeholder:text-gray-500 tabular-nums focus:outline-none focus:border-amber-400/50"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="text-xs text-gray-500 uppercase font-semibold">Series</div>
              <div className="flex items-center gap-2 bg-black/50 rounded-lg p-1">
                <button
                  onClick={() => onUpdate(ex.id, { sets: Math.max(1, ex.sets - 1) })}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                >
                  -
                </button>
                <span className="w-6 text-center text-emerald-400 font-bold tabular-nums">{ex.sets}</span>
                <button
                  onClick={() => onUpdate(ex.id, { sets: ex.sets + 1 })}
                  className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                >
                  +
                </button>
              </div>
            </div>

            {supersetsList.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) onMoveToSuperset(ex.id, e.target.value);
                }}
                className="bg-black/40 border border-emerald-400/25 text-emerald-400 text-xs rounded-lg px-2.5 py-2 focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="">Meter en superserie...</option>
                {supersetsList.map(s => (
                  <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                    {s.name} ({s.rounds} rondas)
                  </option>
                ))}
              </select>
            )}
          </div>

          <DropSetSelector
            sets={ex.sets}
            dropSets={ex.dropSets}
            prefix="S"
            onChange={(nextDropSets) => onUpdate(ex.id, { dropSets: nextDropSets })}
          />

          <WarmupConfigControl
            warmupSets={ex.warmupSets}
            warmupNotes={ex.warmupNotes}
            onChange={(updates) => onUpdate(ex.id, updates)}
          />
        </div>
      </div>
    </Reorder.Item>
  );
};

interface SortableSupersetProps {
  block: { type: 'superset'; superset: SupersetGroup; exercises: Exercise[] };
  onUpdateSuperset: (supersetId: string, updates: Partial<SupersetGroup>) => void;
  onUngroupSuperset: (supersetId: string) => void;
  onDeleteSuperset: (supersetId: string) => void;
  onUpdateExercise: (exId: string, updates: Partial<Exercise>) => void;
  onRenameExercise: (exId: string, newName: string) => string | null;
  onRemoveExercise: (exId: string) => void;
  onDetachExercise: (exId: string) => void;
  onReorderMember: (supersetId: string, exId: string, direction: -1 | 1) => void;
  onOpenAddExerciseToSuperset: (superset: SupersetGroup) => void;
}

const SortableSupersetItem: React.FC<SortableSupersetProps> = ({
  block,
  onUpdateSuperset,
  onUngroupSuperset,
  onDeleteSuperset,
  onUpdateExercise,
  onRenameExercise,
  onRemoveExercise,
  onDetachExercise,
  onReorderMember,
  onOpenAddExerciseToSuperset
}) => {
  const controls = useDragControls();
  const [renamingExId, setRenamingExId] = useState<string | null>(null);
  const { superset, exercises } = block;
  const maxExerciseRounds = exercises.length > 0
    ? Math.max(...exercises.map(ex => Math.max(1, ex.sets || 1)))
    : superset.rounds;

  return (
    <Reorder.Item value={block} dragListener={false} dragControls={controls}>
      <div className="bg-slate-900/80 border border-emerald-400/30 p-4 rounded-2xl space-y-4">
        {/* Cabecera Superserie */}
        <div className="flex items-start gap-2.5">
          <div
            onPointerDown={(e) => controls.start(e)}
            className="flex flex-col items-center justify-center cursor-grab active:cursor-grabbing opacity-60 hover:opacity-100 p-2 touch-none min-w-[40px] mt-1"
            title="Arrastrar superserie completa"
          >
            <GripVertical className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                <input
                  type="text"
                  value={superset.name}
                  onChange={(e) => onUpdateSuperset(superset.id, { name: e.target.value })}
                  placeholder="Ej. Superserie 1"
                  className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 px-2.5 text-emerald-300 font-bold text-base focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => onUngroupSuperset(superset.id)}
                  className="p-2 text-gray-400 hover:text-amber-300 hover:bg-white/5 rounded-lg transition-colors"
                  title="Desagrupar superserie (dejar ejercicios sueltos)"
                >
                  <Unlink className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteSuperset(superset.id)}
                  className="p-2 text-red-400/60 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                  title="Eliminar superserie"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <textarea
              value={superset.notes || ''}
              onChange={(e) => onUpdateSuperset(superset.id, { notes: e.target.value })}
              placeholder="Notas de la superserie (ej. en la misma torre, pausa 60-90 s al terminar la ronda)..."
              rows={2}
              className="w-full bg-black/40 border border-white/10 rounded-lg py-2 px-3 text-sm text-gray-300 focus:outline-none focus:border-emerald-400/50 resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="text-xs text-emerald-400/80 uppercase font-semibold">Rondas base</div>
                <div className="flex items-center gap-2 bg-black/50 rounded-lg p-1">
                  <button
                    onClick={() => onUpdateSuperset(superset.id, { rounds: Math.max(1, superset.rounds - 1) })}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                  >
                    -
                  </button>
                  <span className="w-6 text-center text-emerald-400 font-bold tabular-nums">{superset.rounds}</span>
                  <button
                    onClick={() => onUpdateSuperset(superset.id, { rounds: superset.rounds + 1 })}
                    className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                  >
                    +
                  </button>
                </div>
              </div>
              <span className="text-xs text-gray-400 tabular-nums">
                Hasta {maxExerciseRounds} {maxExerciseRounds === 1 ? 'ronda' : 'rondas'} · {exercises.length} {exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
              </span>
            </div>
          </div>
        </div>

        {/* Lista de ejercicios dentro de la superserie */}
        <div className="space-y-3 pt-3 border-t border-white/10">
          {exercises.map((ex, idx) => (
            <div key={ex.id} className="bg-black/35 border border-white/10 rounded-xl p-3.5 space-y-2.5">
              {renamingExId === ex.id ? (
                <InlineRenameBox
                  initialName={ex.name}
                  onSave={(newName) => onRenameExercise(ex.id, newName)}
                  onCancel={() => setRenamingExId(null)}
                />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="font-semibold text-white text-sm truncate">
                      <span className="text-emerald-400 mr-1.5">{idx + 1}.</span>
                      {ex.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRenamingExId(ex.id)}
                      className="p-1 text-gray-400 hover:text-emerald-400 hover:bg-emerald-400/10 rounded-md shrink-0"
                      title="Renombrar ejercicio"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onReorderMember(superset.id, ex.id, -1)}
                      disabled={idx === 0}
                      className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30"
                      title="Subir en la superserie"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onReorderMember(superset.id, ex.id, 1)}
                      disabled={idx === exercises.length - 1}
                      className="p-1.5 text-gray-400 hover:text-white disabled:opacity-30"
                      title="Bajar en la superserie"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDetachExercise(ex.id)}
                      className="p-1.5 text-gray-400 hover:text-amber-300"
                      title="Sacar de la superserie (dejar suelto)"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onRemoveExercise(ex.id)}
                      className="p-1.5 text-red-400/60 hover:text-red-400"
                      title="Quitar ejercicio de la rutina"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <input
                type="text"
                value={ex.notes || ''}
                onChange={(e) => onUpdateExercise(ex.id, { notes: e.target.value })}
                placeholder="Aclaración técnica del ejercicio..."
                className="w-full bg-slate-900/70 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-gray-300 focus:outline-none focus:border-emerald-400/50"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={ex.targetWeight || ''}
                  onChange={(e) => onUpdateExercise(ex.id, { targetWeight: e.target.value })}
                  placeholder="Peso obj. (kg)"
                  className="w-full bg-slate-900/70 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-amber-200 placeholder:text-gray-500 tabular-nums focus:outline-none focus:border-amber-400/50"
                />
                <input
                  type="text"
                  value={ex.targetReps || ''}
                  onChange={(e) => onUpdateExercise(ex.id, { targetReps: e.target.value })}
                  placeholder="Reps obj. (ej. 10-12)"
                  className="w-full bg-slate-900/70 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-amber-200 placeholder:text-gray-500 tabular-nums focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-gray-400">Rondas de este ejercicio</span>
                <div className="flex items-center gap-2 bg-black/50 rounded-lg p-1">
                  <button
                    onClick={() => onUpdateExercise(ex.id, { sets: Math.max(1, ex.sets - 1) })}
                    className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                  >
                    -
                  </button>
                  <span className="w-6 text-center text-emerald-400 font-bold text-xs tabular-nums">{ex.sets}</span>
                  <button
                    onClick={() => onUpdateExercise(ex.id, { sets: ex.sets + 1 })}
                    className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-white bg-white/5 rounded-md"
                  >
                    +
                  </button>
                </div>
              </div>

              <DropSetSelector
                sets={ex.sets}
                dropSets={ex.dropSets}
                prefix="R"
                onChange={(nextDropSets) => onUpdateExercise(ex.id, { dropSets: nextDropSets })}
              />

              <WarmupConfigControl
                warmupSets={ex.warmupSets}
                warmupNotes={ex.warmupNotes}
                onChange={(updates) => onUpdateExercise(ex.id, updates)}
              />
            </div>
          ))}

          {exercises.length < 2 && (
            <p className="text-xs text-amber-300/80 px-1">
              Agregá al menos 2 ejercicios para completar esta superserie.
            </p>
          )}

          <button
            onClick={() => onOpenAddExerciseToSuperset(superset)}
            className="w-full py-2.5 min-h-[44px] bg-emerald-400/10 text-emerald-400 border border-emerald-400/25 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 hover:bg-emerald-400/20 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Agregar ejercicio a {superset.name || 'Superserie'}
          </button>
        </div>
      </div>
    </Reorder.Item>
  );
};

export default function EditRoutineView({ routine, exerciseBank, availableGroups = [], onUpdate, onRenameExercise, onClose, onArchive, onDelete }: Props) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [targetSupersetForAdd, setTargetSupersetForAdd] = useState<SupersetGroup | null>(null);
  const [isAddSupersetModalOpen, setIsAddSupersetModalOpen] = useState(false);
  const [newSupersetName, setNewSupersetName] = useState('');
  const [newSupersetRounds, setNewSupersetRounds] = useState(3);
  const [newSupersetNotes, setNewSupersetNotes] = useState('');

  const [title, setTitle] = useState(routine.title);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [customGroupInput, setCustomGroupInput] = useState('');
  const [isAddingCustomGroup, setIsAddingCustomGroup] = useState(false);

  const resolvedGroup = resolveRoutineGroup({ title, group: routine.group });
  const suggestedGroups = Array.from(
    new Set([
      ...availableGroups,
      ...(resolvedGroup.name ? [resolvedGroup.name] : [])
    ])
  );

  const handleSelectGroup = (nextGroup: string | null) => {
    if (nextGroup === null) {
      onUpdate({ ...routine, group: '' });
    } else {
      onUpdate({ ...routine, group: nextGroup });
    }
    setIsAddingCustomGroup(false);
    setCustomGroupInput('');
  };

  const handleApplyCustomGroup = () => {
    const trimmed = customGroupInput.trim();
    if (!trimmed) return;
    handleSelectGroup(trimmed);
  };

  const activeExercises = routine.exercises.filter(ex => ex.isActive !== false);
  const inactiveExercises = routine.exercises.filter(ex => ex.isActive === false);
  const supersetsMap = routine.supersets || {};
  const supersetsList = Object.values(supersetsMap);

  const populatedBlocks = groupExercisesIntoBlocks(activeExercises, supersetsMap);
  const presentSupersetIds = new Set(
    populatedBlocks
      .filter((b): b is { type: 'superset'; superset: SupersetGroup; exercises: Exercise[] } => b.type === 'superset')
      .map(b => b.superset.id)
  );
  const emptySupersetBlocks: RoutineBlock[] = supersetsList
    .filter(s => !presentSupersetIds.has(s.id))
    .map(s => ({ type: 'superset', superset: s, exercises: [] }));
  const blocks: RoutineBlock[] = [...populatedBlocks, ...emptySupersetBlocks];

  const handleUpdateExercise = (exId: string, updates: Partial<Exercise>) => {
    const newExs = routine.exercises.map(ex => {
      if (ex.id !== exId) return ex;
      const merged: Exercise = { ...ex, ...updates };
      if (updates.sets !== undefined && merged.dropSets && merged.dropSets.length > 0) {
        const cleaned = normalizeDropSets(merged.dropSets, merged.sets);
        if (cleaned.length > 0) merged.dropSets = cleaned;
        else delete merged.dropSets;
      } else if ('dropSets' in updates && (!updates.dropSets || updates.dropSets.length === 0)) {
        delete merged.dropSets;
      }
      if ('warmupSets' in updates && (!updates.warmupSets || updates.warmupSets <= 0)) {
        delete merged.warmupSets;
      }
      if ('warmupNotes' in updates && !updates.warmupNotes) {
        delete merged.warmupNotes;
      }
      return merged;
    });
    onUpdate({ ...routine, exercises: newExs });
  };

  const handleAddExercise = (newEx: Exercise) => {
    const existingIdx = routine.exercises.findIndex(e => e.id === newEx.id);
    let updatedExercises: Exercise[];

    if (existingIdx >= 0) {
      updatedExercises = routine.exercises.map((ex, i) =>
        i === existingIdx ? { ...newEx, isActive: true } : ex
      );
    } else if (newEx.supersetId) {
      let insertAt = -1;
      routine.exercises.forEach((ex, i) => {
        if (ex.supersetId === newEx.supersetId && ex.isActive !== false) {
          insertAt = i;
        }
      });
      if (insertAt >= 0) {
        updatedExercises = [
          ...routine.exercises.slice(0, insertAt + 1),
          newEx,
          ...routine.exercises.slice(insertAt + 1)
        ];
      } else {
        updatedExercises = [...routine.exercises, newEx];
      }
    } else {
      updatedExercises = [...routine.exercises, newEx];
    }

    onUpdate({ ...routine, exercises: updatedExercises });
    setIsAddModalOpen(false);
    setTargetSupersetForAdd(null);
  };

  const handleRemoveExercise = (exId: string) => {
    const newExs = routine.exercises.map(ex => {
      if (ex.id === exId) {
        const copy = { ...ex, isActive: false };
        delete copy.supersetId;
        return copy;
      }
      return ex;
    });
    onUpdate({ ...routine, exercises: newExs });
  };

  const handleDetachExercise = (exId: string) => {
    const target = routine.exercises.find(e => e.id === exId);
    if (!target || !target.supersetId) return;
    const sId = target.supersetId;

    const withoutTarget = routine.exercises.filter(e => e.id !== exId);
    let lastSupersetIdx = -1;
    withoutTarget.forEach((e, i) => {
      if (e.supersetId === sId && e.isActive !== false) {
        lastSupersetIdx = i;
      }
    });

    const detachedEx: Exercise = { ...target };
    delete detachedEx.supersetId;

    const newExercises = lastSupersetIdx >= 0
      ? [
          ...withoutTarget.slice(0, lastSupersetIdx + 1),
          detachedEx,
          ...withoutTarget.slice(lastSupersetIdx + 1)
        ]
      : [...withoutTarget, detachedEx];

    onUpdate({ ...routine, exercises: newExercises });
  };

  const handleMoveToSuperset = (exId: string, supersetId: string) => {
    const superset = supersetsMap[supersetId];
    const target = routine.exercises.find(e => e.id === exId);
    if (!superset || !target) return;

    const updatedEx: Exercise = {
      ...target,
      supersetId,
      sets: target.sets || superset.rounds
    };

    const withoutTarget = routine.exercises.filter(e => e.id !== exId);
    let lastMemberIdx = -1;
    withoutTarget.forEach((e, i) => {
      if (e.supersetId === supersetId && e.isActive !== false) {
        lastMemberIdx = i;
      }
    });

    const newExercises = lastMemberIdx >= 0
      ? [
          ...withoutTarget.slice(0, lastMemberIdx + 1),
          updatedEx,
          ...withoutTarget.slice(lastMemberIdx + 1)
        ]
      : [...withoutTarget, updatedEx];

    onUpdate({ ...routine, exercises: newExercises });
  };

  const handleReorderBlocks = (newBlocks: RoutineBlock[]) => {
    const flattenedActive: Exercise[] = [];
    newBlocks.forEach(b => {
      if (b.type === 'single') {
        flattenedActive.push(b.exercise);
      } else {
        flattenedActive.push(...b.exercises);
      }
    });
    onUpdate({ ...routine, exercises: [...flattenedActive, ...inactiveExercises] });
  };

  const handleUpdateSuperset = (supersetId: string, updates: Partial<SupersetGroup>) => {
    const current = supersetsMap[supersetId];
    if (!current) return;
    const oldRounds = current.rounds;
    const updatedSuperset = { ...current, ...updates };
    const newSupersets = { ...supersetsMap, [supersetId]: updatedSuperset };

    let newExercises = routine.exercises;
    // Update exercises that followed the base round count, preserving custom ones
    if (updates.rounds !== undefined) {
      newExercises = routine.exercises.map(ex => {
        if (ex.supersetId === supersetId && ex.isActive !== false && ex.sets === oldRounds) {
          const nextSets = updates.rounds!;
          const copy: Exercise = { ...ex, sets: nextSets };
          if (copy.dropSets && copy.dropSets.length > 0) {
            const cleaned = normalizeDropSets(copy.dropSets, nextSets);
            if (cleaned.length > 0) copy.dropSets = cleaned;
            else delete copy.dropSets;
          }
          return copy;
        }
        return ex;
      });
    }

    onUpdate({ ...routine, supersets: newSupersets, exercises: newExercises });
  };

  const handleUngroupSuperset = (supersetId: string) => {
    const newSupersets = { ...supersetsMap };
    delete newSupersets[supersetId];
    const newExercises = routine.exercises.map(ex => {
      if (ex.supersetId === supersetId) {
        const copy = { ...ex };
        delete copy.supersetId;
        return copy;
      }
      return ex;
    });
    onUpdate({ ...routine, supersets: newSupersets, exercises: newExercises });
  };

  const handleDeleteSuperset = (supersetId: string) => {
    const sup = supersetsMap[supersetId];
    const hasMembers = activeExercises.some(ex => ex.supersetId === supersetId);
    if (hasMembers && !window.confirm(`¿Eliminar "${sup?.name || 'Superserie'}" y quitar sus ejercicios de esta rutina? (Tu historial pasado se conserva intacto)`)) {
      return;
    }
    const newSupersets = { ...supersetsMap };
    delete newSupersets[supersetId];
    const newExercises = routine.exercises.map(ex => {
      if (ex.supersetId === supersetId) {
        const copy = { ...ex, isActive: false };
        delete copy.supersetId;
        return copy;
      }
      return ex;
    });
    onUpdate({ ...routine, supersets: newSupersets, exercises: newExercises });
  };

  const handleReorderMember = (supersetId: string, exId: string, direction: -1 | 1) => {
    const memberIndices: number[] = [];
    routine.exercises.forEach((ex, idx) => {
      if (ex.supersetId === supersetId && ex.isActive !== false) {
        memberIndices.push(idx);
      }
    });
    const posInGroup = memberIndices.findIndex(idx => routine.exercises[idx].id === exId);
    const targetPos = posInGroup + direction;
    if (posInGroup < 0 || targetPos < 0 || targetPos >= memberIndices.length) return;

    const newExercises = [...routine.exercises];
    const idxA = memberIndices[posInGroup];
    const idxB = memberIndices[targetPos];
    const temp = newExercises[idxA];
    newExercises[idxA] = newExercises[idxB];
    newExercises[idxB] = temp;

    onUpdate({ ...routine, exercises: newExercises });
  };

  const openCreateSupersetModal = () => {
    setNewSupersetName(`Superserie ${supersetsList.length + 1}`);
    setNewSupersetRounds(3);
    setNewSupersetNotes('');
    setIsAddSupersetModalOpen(true);
  };

  const handleCreateSuperset = () => {
    const trimmedName = newSupersetName.trim() || `Superserie ${supersetsList.length + 1}`;
    const newId = 'superset_' + Date.now();
    const newSuperset: SupersetGroup = {
      id: newId,
      name: trimmedName,
      rounds: Math.max(1, newSupersetRounds),
      notes: newSupersetNotes.trim()
    };

    onUpdate({
      ...routine,
      supersets: {
        ...supersetsMap,
        [newId]: newSuperset
      }
    });
    setIsAddSupersetModalOpen(false);
  };

  const handleArchive = () => {
    if (window.confirm(`¿Archivar "${title || routine.title}"? Dejará de mostrarse en la pantalla principal, pero conservarás todo su historial y podrás restaurarla cuando quieras.`)) {
      onArchive();
    }
  };

  const handleDelete = () => {
    if (window.confirm('¿Estás seguro de eliminar esta rutina por completo? No podrás recuperarla.')) {
      onDelete();
    }
  };

  const handleSaveTitle = () => {
    onUpdate({ ...routine, title });
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
      className="max-w-[600px] mx-auto pb-24 px-4 pt-5"
    >
      <header className="flex justify-between items-center mb-8">
        <button onClick={onClose} className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 transition-colors min-h-[44px]">
          <ChevronLeft className="w-5 h-5" />
          <span className="font-semibold text-sm">Volver</span>
        </button>
        <div className="text-sm font-semibold text-gray-500 uppercase tracking-widest">
          Editor de Plantilla
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleArchive}
            title="Archivar rutina"
            className="p-2.5 text-amber-400 hover:bg-amber-400/10 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
          >
            <Archive className="w-5 h-5" />
          </button>
          <button
            onClick={handleDelete}
            title="Eliminar rutina permanentemente"
            className="p-2.5 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="mb-6 relative">
        {isEditingTitle ? (
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => { handleSaveTitle(); setIsEditingTitle(false); }}
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') { handleSaveTitle(); setIsEditingTitle(false); } }}
            className="w-full bg-slate-900 text-2xl font-bold text-white border-b-2 border-emerald-400 pb-2 px-2 focus:outline-none rounded-t-lg transition-all"
          />
        ) : (
          <div
            onClick={() => setIsEditingTitle(true)}
            className="flex items-center justify-between group cursor-pointer border-b border-transparent hover:border-white/20 pb-2 transition-all"
          >
            <h2 className="text-2xl font-bold text-white pr-8">{title}</h2>
            <div className="p-2 bg-white/5 rounded-xl group-hover:bg-white/10 transition-colors">
              <PenLine className="w-5 h-5 text-gray-400 group-hover:text-white" />
            </div>
          </div>
        )}
      </div>

      <div className="mb-5 bg-slate-900/70 border border-white/10 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
            <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
            <span>Set / Grupo</span>
          </div>
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <span className="font-semibold text-emerald-300">{resolvedGroup.label}</span>
            {resolvedGroup.isAutoDetected && (
              <span className="text-[11px] text-gray-500">(detectado)</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {suggestedGroups.map((grp) => {
            const isActive = resolvedGroup.name === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => handleSelectGroup(grp)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-emerald-400/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:text-white hover:border-white/25'
                }`}
              >
                {grp}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleSelectGroup(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              resolvedGroup.key === UNGROUPED_KEY
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-black/40 border-white/10 text-gray-500 hover:text-gray-300 hover:border-white/20'
            }`}
          >
            Sin Set
          </button>
          <button
            type="button"
            onClick={() => setIsAddingCustomGroup(!isAddingCustomGroup)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-dashed border-emerald-400/40 text-emerald-400 hover:bg-emerald-400/10 transition-colors cursor-pointer"
          >
            + Nuevo Set
          </button>
        </div>

        {isAddingCustomGroup && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={customGroupInput}
              onChange={(e) => setCustomGroupInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyCustomGroup();
                if (e.key === 'Escape') {
                  setIsAddingCustomGroup(false);
                  setCustomGroupInput('');
                }
              }}
              placeholder="Ej: Set E, Fuerza, Vacaciones..."
              autoFocus
              className="flex-1 bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={handleApplyCustomGroup}
              disabled={!customGroupInput.trim()}
              className="px-3.5 py-2 bg-emerald-400 text-black text-xs font-bold rounded-lg hover:bg-emerald-300 disabled:opacity-40 cursor-pointer"
            >
              Guardar
            </button>
          </div>
        )}
      </div>

      <div className="mb-6 text-sm text-gray-400">
        Arrastrá para reordenar ejercicios o superseries completas. Podés marcar qué series llevan Drop Set en esta rutina, renombrar ejercicios sin perder historial y definir objetivos.
      </div>

      <Reorder.Group axis="y" values={blocks} onReorder={handleReorderBlocks} className="space-y-4">
        {blocks.map((block) =>
          block.type === 'single' ? (
            <SortableSingleItem
              key={`single_${block.exercise.id}`}
              block={block}
              supersetsList={supersetsList}
              onRemove={handleRemoveExercise}
              onUpdate={handleUpdateExercise}
              onRename={onRenameExercise}
              onMoveToSuperset={handleMoveToSuperset}
            />
          ) : (
            <SortableSupersetItem
              key={`superset_${block.superset.id}`}
              block={block}
              onUpdateSuperset={handleUpdateSuperset}
              onUngroupSuperset={handleUngroupSuperset}
              onDeleteSuperset={handleDeleteSuperset}
              onUpdateExercise={handleUpdateExercise}
              onRenameExercise={onRenameExercise}
              onRemoveExercise={handleRemoveExercise}
              onDetachExercise={handleDetachExercise}
              onReorderMember={handleReorderMember}
              onOpenAddExerciseToSuperset={(superset) => {
                setTargetSupersetForAdd(superset);
                setIsAddModalOpen(true);
              }}
            />
          )
        )}
      </Reorder.Group>

      {blocks.length === 0 && (
        <div className="text-center py-10 bg-slate-900/30 border border-dashed border-white/10 rounded-2xl mb-4">
          <p className="text-gray-500 font-medium">No hay ejercicios en esta rutina.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
        <button
          onClick={() => {
            setTargetSupersetForAdd(null);
            setIsAddModalOpen(true);
          }}
          className="w-full py-3.5 min-h-[48px] bg-emerald-400/10 text-emerald-400 border border-emerald-400/30 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-400/20 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" /> Añadir Ejercicio
        </button>

        <button
          onClick={openCreateSupersetModal}
          className="w-full py-3.5 min-h-[48px] bg-slate-900 text-white border border-emerald-400/40 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-400/10 transition-all cursor-pointer"
        >
          <Layers className="w-5 h-5 text-emerald-400" /> Añadir Superserie
        </button>
      </div>

      {isAddModalOpen && (
        <AddExerciseModal
          onClose={() => {
            setIsAddModalOpen(false);
            setTargetSupersetForAdd(null);
          }}
          onAdd={handleAddExercise}
          exerciseBank={exerciseBank}
          defaultSets={targetSupersetForAdd?.rounds}
          supersetId={targetSupersetForAdd?.id}
          supersetName={targetSupersetForAdd?.name}
          activeExerciseIds={activeExercises.map(e => e.id)}
        />
      )}

      {isAddSupersetModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-[400px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-emerald-400 flex items-center gap-2">
                <Layers className="w-5 h-5" /> Nueva Superserie
              </h3>
              <button
                onClick={() => setIsAddSupersetModalOpen(false)}
                className="p-2 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Nombre o Número *</label>
                <input
                  type="text"
                  value={newSupersetName}
                  onChange={(e) => setNewSupersetName(e.target.value)}
                  placeholder="Ej. Superserie 1"
                  className="w-full min-h-[44px] bg-black/30 border border-white/10 rounded-lg p-2.5 text-white focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Rondas base sugeridas *</label>
                <input
                  type="number"
                  min={1}
                  value={newSupersetRounds}
                  onChange={(e) => setNewSupersetRounds(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full min-h-[44px] bg-black/30 border border-white/10 rounded-lg p-2.5 text-white tabular-nums focus:outline-none focus:border-emerald-400"
                />
                <p className="text-xs text-gray-500 mt-1">Después podés cambiar las rondas de cada ejercicio individualmente.</p>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1.5">Notas de la Superserie (Opcional)</label>
                <textarea
                  value={newSupersetNotes}
                  onChange={(e) => setNewSupersetNotes(e.target.value)}
                  rows={3}
                  placeholder="Ej. 4 rondas en la misma torre. Pausa 60-90 s al terminar la ronda..."
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-emerald-400 resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setIsAddSupersetModalOpen(false)}
                className="px-4 py-2.5 min-h-[44px] rounded-lg border border-gray-600 text-gray-300 hover:bg-white/5"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateSuperset}
                className="px-5 py-2.5 min-h-[44px] rounded-lg bg-emerald-400 text-black font-semibold hover:brightness-110"
              >
                Crear Superserie
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
