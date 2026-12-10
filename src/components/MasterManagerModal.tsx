import React, { useState } from 'react';
import { MasterExercise } from '../utils/storage';
import { RoutineConfig } from '../types';
import { Trash2, X, Info, Pencil, Check } from 'lucide-react';

interface Props {
  masterDict: Record<string, MasterExercise>;
  routineConfig: RoutineConfig;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, name: string, notes: string) => void;
}

export default function MasterManagerModal({ masterDict, routineConfig, onClose, onDelete, onUpdate }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const sortedExercises = Object.values(masterDict).sort((a, b) => a.name.localeCompare(b.name));

  const handleDelete = (exId: string, exName: string) => {
    // Check if used in any active or archived routine
    const usedInRoutines = Object.values(routineConfig).filter(r => 
        r.exercises?.some(ex => ex.id === exId && ex.isActive !== false)
    );

    if (usedInRoutines.length > 0) {
        const routineNames = usedInRoutines.map(r => r.archived ? `${r.title} (archivada)` : r.title).join(', ');
        alert(`⚠️ No podés borrar "${exName}" porque figura en: ${routineNames}. Por favor, quitalo de esas rutinas primero.`);
        return;
    }

    if (confirm(`¿Seguro que querés borrar "${exName}" del Maestro? Tu historial anterior se mantendrá intacto.`)) {
        onDelete(exId);
    }
  };

  const startEdit = (m: MasterExercise) => {
      setEditingId(m.id);
      setEditName(m.name);
      setEditNotes(m.notes);
      setEditError(null);
  };

  const saveEdit = () => {
      if (!editingId) return;
      const trimmedName = editName.trim();
      if (!trimmedName) {
          setEditError('El nombre del ejercicio no puede quedar vacío.');
          return;
      }
      const duplicate = Object.values(masterDict).find(
          other => other.id !== editingId && other.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
          setEditError(`Ya existe otro ejercicio llamado "${duplicate.name}".`);
          return;
      }
      onUpdate(editingId, trimmedName, editNotes.trim());
      setEditingId(null);
      setEditError(null);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[2000] p-4">
      <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl shadow-emerald-900/20">
        
        <div className="p-5 border-b border-white/10 flex justify-between items-center bg-slate-900/80 sticky top-0">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              Maestro de Ejercicios
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Renombrá ejercicios o editá aclaraciones sin perder tu historial.
            </p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-white bg-white/5 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 flex-1">
            <div className="flex flex-col gap-3">
                {sortedExercises.map(m => {
                    const activeIn = Object.values(routineConfig)
                        .filter(r => !r.archived && r.exercises?.some(ex => ex.id === m.id && ex.isActive !== false))
                        .map(r => r.title);
                    const archivedIn = Object.values(routineConfig)
                        .filter(r => r.archived && r.exercises?.some(ex => ex.id === m.id && ex.isActive !== false))
                        .map(r => r.title);

                    if (editingId === m.id) {
                        return (
                            <div key={m.id} className="bg-black/40 border border-emerald-500/50 rounded-xl p-4 space-y-3">
                                <div>
                                    <label className="block text-xs text-gray-400 mb-1">Nombre del ejercicio</label>
                                    <input 
                                        value={editName}
                                        onChange={e => {
                                            setEditName(e.target.value);
                                            if (editError) setEditError(null);
                                        }}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') saveEdit();
                                            if (e.key === 'Escape') { setEditingId(null); setEditError(null); }
                                        }}
                                        className="w-full bg-slate-900 border border-white/20 rounded-lg p-2.5 text-white font-bold focus:outline-none focus:border-emerald-400"
                                        placeholder="Nombre del Ejercicio"
                                        autoFocus
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-400 mb-1">Aclaraciones técnicas</label>
                                    <textarea 
                                        value={editNotes}
                                        onChange={e => setEditNotes(e.target.value)}
                                        className="w-full bg-slate-900 border border-white/20 rounded-lg p-2.5 text-sm text-gray-300 focus:outline-none focus:border-emerald-400"
                                        placeholder="Aclaraciones técnicas..."
                                        rows={2}
                                    />
                                </div>
                                <p className="text-xs text-gray-400">
                                    El cambio de nombre se actualiza automáticamente en todas tus rutinas conservando todo tu historial guardado.
                                </p>
                                {editError && (
                                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                                        {editError}
                                    </p>
                                )}
                                <div className="flex justify-end gap-2 mt-2">
                                    <button onClick={() => { setEditingId(null); setEditError(null); }} className="px-3.5 py-2 text-sm text-gray-400 hover:bg-white/10 rounded-lg">Cancelar</button>
                                    <button onClick={saveEdit} className="px-4 py-2 text-sm bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 flex items-center gap-1.5 font-medium">
                                        <Check className="w-4 h-4" /> Guardar
                                    </button>
                                </div>
                            </div>
                        );
                    }

                    return (
                        <div key={m.id} className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-start gap-4 hover:border-white/20 transition group">
                            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => startEdit(m)}>
                                <h3 className="font-bold text-white text-lg flex items-center gap-2 group-hover:text-emerald-400 transition">
                                    {m.name}
                                </h3>
                                {m.notes && <p className="text-sm text-gray-400 mt-1">{m.notes}</p>}
                                
                                {(activeIn.length > 0 || archivedIn.length > 0) && (
                                    <div className="flex flex-wrap gap-1.5 mt-3">
                                        {activeIn.length > 0 && (
                                            <div className="flex items-center gap-1.5 text-xs text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md">
                                                <Info className="w-3 h-3 shrink-0" /> Activo en: {activeIn.join(', ')}
                                            </div>
                                        )}
                                        {archivedIn.length > 0 && (
                                            <div className="flex items-center gap-1.5 text-xs text-amber-300/80 bg-amber-400/10 px-2 py-1 rounded-md">
                                                <Info className="w-3 h-3 shrink-0" /> En archivadas: {archivedIn.join(', ')}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5 self-end sm:self-start">
                                <button
                                    onClick={() => startEdit(m)}
                                    className="p-2 text-gray-400 hover:text-emerald-400 hover:bg-emerald-400/10 rounded-lg transition"
                                    title="Renombrar o editar aclaraciones"
                                >
                                    <Pencil className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleDelete(m.id, m.name)} className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition" title="Eliminar">
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    );
                })}

                {sortedExercises.length === 0 && (
                    <div className="text-center py-10 text-gray-500">
                        No hay ejercicios en el Maestro.
                    </div>
                )}
            </div>
        </div>

      </div>
    </div>
  );
}
