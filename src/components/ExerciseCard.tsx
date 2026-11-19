import React, { useState, useEffect, useCallback, memo } from 'react';
import { Timer, Check, Plus, Minus } from 'lucide-react';
import { Exercise } from '../types/workout';
import { sounds } from '../utils/audio';
import { timerService } from '../utils/timerService';

interface ExerciseCardProps {
  exercise: Exercise;
  isCompleted: boolean;
  weight: string;
  previousWeight?: string;
  onToggleCheck: (id: string) => void;
  onWeightChange: (id: string, weight: string) => void;
}

export const ExerciseCard: React.FC<ExerciseCardProps> = memo(({
  exercise,
  isCompleted,
  weight,
  previousWeight,
  onToggleCheck,
  onWeightChange,
}) => {
  const [localWeight, setLocalWeight] = useState(weight);
  const debounceTimerRef = React.useRef<number | null>(null);

  // Sync if external weight changes
  useEffect(() => {
    setLocalWeight(weight);
  }, [weight]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleCheck = useCallback(() => {
    onToggleCheck(exercise.id);
    sounds.playCheck();
  }, [exercise.id, onToggleCheck]);

  const handleTimerClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    timerService.start(exercise.restSeconds, exercise.name);
  }, [exercise.restSeconds, exercise.name]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalWeight(val);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      onWeightChange(exercise.id, val);
    }, 300);
  };

  const handleInputBlur = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onWeightChange(exercise.id, localWeight);
  };

  const adjustWeight = (delta: number) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const currentNum = parseFloat(localWeight.replace(',', '.')) || 0;
    const newNum = Math.max(0, currentNum + delta);
    const formatted = newNum % 1 === 0 ? String(newNum) : newNum.toFixed(1).replace('.', ',');
    setLocalWeight(formatted);
    onWeightChange(exercise.id, formatted);
    sounds.playCheck();
  };

  const currentNum = parseFloat(localWeight.replace(',', '.'));
  const prevNum = previousWeight ? parseFloat(previousWeight.replace(',', '.')) : NaN;
  const hasProgressed = !isNaN(currentNum) && !isNaN(prevNum) && currentNum > prevNum;

  const isOptional = exercise.isOptional;

  return (
    <div
      className={`border rounded-xl p-3 shadow-xs transition-all duration-150 select-none ${
        isCompleted
          ? 'opacity-45 bg-stone-100/90 dark:bg-stone-900/40 border-stone-200/60 dark:border-stone-800/50'
          : isOptional
          ? 'bg-stone-50/80 dark:bg-stone-900/60 border-dashed border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
          : 'bg-white dark:bg-stone-900/90 border-stone-200/90 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        {/* Checkbox and Info */}
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            onClick={handleCheck}
            className={`w-[1.35rem] h-[1.35rem] rounded-[6px] border flex items-center justify-center transition-colors shrink-0 mt-0.5 cursor-pointer ${
              isCompleted
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-700 hover:border-stone-500'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3
                onClick={handleCheck}
                className={`text-xs font-semibold cursor-pointer transition-colors ${
                  isCompleted
                    ? 'line-through text-stone-500 dark:text-stone-400'
                    : isOptional
                    ? 'text-stone-600 dark:text-stone-400 font-medium'
                    : 'text-stone-900 dark:text-stone-100'
                }`}
              >
                {exercise.name}
              </h3>

              {isOptional && (
                <span className="text-[9px] font-medium tracking-tight px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-800 text-stone-500 dark:text-stone-400 shrink-0">
                  Opcional (*)
                </span>
              )}

              {hasProgressed && (
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                  +{(currentNum - prevNum).toFixed(1).replace(/\.0$/, '').replace('.', ',')}kg
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="text-[11px] font-bold text-stone-800 dark:text-stone-200 font-mono tracking-tight bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded">
                {exercise.targetSetsReps}
              </span>

              {exercise.restSeconds > 0 && (
                <button
                  type="button"
                  onClick={handleTimerClick}
                  title={`Iniciar descanso (${exercise.restSeconds}s)`}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800/80 hover:bg-stone-200 dark:hover:bg-stone-700 active:scale-95 px-1.5 py-0.5 rounded border border-stone-200/50 dark:border-stone-700/50 transition cursor-pointer"
                >
                  <Timer className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{exercise.restSeconds}s</span>
                </button>
              )}

              {previousWeight && (
                <span className="text-[9px] font-mono text-stone-400 dark:text-stone-500">
                  Ant: {previousWeight}kg
                </span>
              )}
            </div>

            {exercise.notes && (
              <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                {exercise.notes}
              </p>
            )}
          </div>
        </div>

        {/* Load Input (kg) with gym-friendly steppers */}
        {exercise.hasWeightInput && (
          <div className="shrink-0 flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustWeight(-2.5)}
              title="-2.5 kg"
              className="w-6 h-7 flex items-center justify-center rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 text-[10px] font-bold transition active:scale-90 cursor-pointer select-none"
            >
              <Minus className="w-2.5 h-2.5" />
            </button>

            <div className="w-14">
              <input
                type="text"
                inputMode="decimal"
                value={localWeight}
                placeholder="kg"
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                className="w-full text-center text-xs font-mono font-medium bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md py-1 px-1 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-hidden focus:border-stone-400 dark:focus:border-stone-500 focus:bg-white dark:focus:bg-stone-900 transition"
                aria-label={`Carga para ${exercise.name}`}
              />
            </div>

            <button
              type="button"
              onClick={() => adjustWeight(2.5)}
              title="+2.5 kg"
              className="w-6 h-7 flex items-center justify-center rounded bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 text-[10px] font-bold transition active:scale-90 cursor-pointer select-none"
            >
              <Plus className="w-2.5 h-2.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

ExerciseCard.displayName = 'ExerciseCard';
