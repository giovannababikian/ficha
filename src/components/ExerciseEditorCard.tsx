import React, { memo } from 'react';
import { ChevronUp, ChevronDown, Trash2, Star, Dumbbell } from 'lucide-react';
import { Exercise } from '../types/workout';

interface ExerciseEditorCardProps {
  exercise: Exercise;
  index: number;
  totalCount: number;
  onUpdate: (index: number, patch: Partial<Exercise>) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onDelete: (index: number) => void;
}

export const ExerciseEditorCard: React.FC<ExerciseEditorCardProps> = memo(({
  exercise,
  index,
  totalCount,
  onUpdate,
  onMove,
  onDelete,
}) => {
  return (
    <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl p-3 shadow-xs space-y-2.5">
      {/* Top Row: Index + Name + Reorder + Delete */}
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-mono font-bold text-stone-400 w-5 text-center shrink-0">
          {index + 1}.
        </span>
        <input
          type="text"
          value={exercise.name}
          onChange={e => onUpdate(index, { name: e.target.value })}
          placeholder="Nome do exercício"
          className="flex-1 min-w-0 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-emerald-500"
        />

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(index, -1)}
            title="Mover para cima"
            className="w-6 h-7 flex items-center justify-center rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === totalCount - 1}
            onClick={() => onMove(index, 1)}
            title="Mover para baixo"
            className="w-6 h-7 flex items-center justify-center rounded-md bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(index)}
            title="Remover exercício"
            className="w-6 h-7 flex items-center justify-center rounded-md text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Middle Row: Sets/Reps + Rest Seconds */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-0.5">
            Séries × Reps
          </label>
          <input
            type="text"
            value={exercise.targetSetsReps}
            onChange={e => onUpdate(index, { targetSetsReps: e.target.value })}
            placeholder="Ex: 3 × 8–10"
            className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1 text-xs font-mono text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-0.5">
            Descanso (segundos)
          </label>
          <input
            type="number"
            min={0}
            step={15}
            value={exercise.restSeconds}
            onChange={e =>
              onUpdate(index, { restSeconds: Math.max(0, Number(e.target.value) || 0) })
            }
            placeholder="90"
            className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1 text-xs font-mono text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Notes Input */}
      <div>
        <input
          type="text"
          value={exercise.notes}
          onChange={e => onUpdate(index, { notes: e.target.value })}
          placeholder="Observações / cadência / cuidados (opcional)"
          className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2.5 py-1 text-[11px] text-stone-600 dark:text-stone-300 focus:outline-hidden focus:border-emerald-500"
        />
      </div>

      {/* Bottom Flags: Optional (*) and Weight Input */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUpdate(index, { isOptional: !exercise.isOptional })}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
              exercise.isOptional
                ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
            }`}
          >
            <Star className="w-2.5 h-2.5" />
            <span>Opcional (*)</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdate(index, { hasWeightInput: !exercise.hasWeightInput })}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
              exercise.hasWeightInput
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
            }`}
          >
            <Dumbbell className="w-2.5 h-2.5" />
            <span>{exercise.hasWeightInput ? 'Com carga (kg)' : 'Peso corporal'}</span>
          </button>
        </div>
      </div>
    </div>
  );
});

ExerciseEditorCard.displayName = 'ExerciseEditorCard';
