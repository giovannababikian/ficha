import React, { memo, useCallback } from 'react';
import { Timer, Check, Flame } from 'lucide-react';
import { sounds } from '../utils/audio';
import { timerService } from '../utils/timerService';

interface CardioBlockCardProps {
  text: string;
  tag?: string;
  id: string;
  isCompleted: boolean;
  onToggleCheck: (id: string) => void;
}

export const CardioBlockCard: React.FC<CardioBlockCardProps> = memo(({
  text,
  tag,
  id,
  isCompleted,
  onToggleCheck,
}) => {
  const handleCheck = useCallback(() => {
    onToggleCheck(id);
    sounds.playCheck();
  }, [id, onToggleCheck]);

  // Determine suggested timer in seconds if applicable
  const getTimerSeconds = (): number | null => {
    if (text.includes('12 min AMRAP')) return 12 * 60;
    if (text.includes('20 min')) return 20 * 60;
    if (text.includes("3' forte / 1' leve")) return 4 * 60; // 4 min interval block
    return null;
  };

  const timerSec = getTimerSeconds();

  const handleStartTimer = () => {
    if (timerSec) {
      timerService.start(timerSec, text);
    }
  };

  return (
    <div
      className={`rounded-xl p-3 border transition-all duration-150 select-none ${
        isCompleted
          ? 'opacity-40 bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/50 dark:border-rose-900/30'
          : 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-900/60 shadow-xs'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            onClick={handleCheck}
            className={`w-[1.35rem] h-[1.35rem] rounded-[6px] border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isCompleted
                ? 'bg-rose-600 border-rose-600 text-white'
                : 'bg-white dark:bg-stone-800 border-rose-300 dark:border-rose-800 hover:border-rose-500'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1">
                <Flame className="w-3 h-3 text-rose-500" />
                <span>{tag || 'Bloco Cardio'}</span>
              </span>
            </div>

            <p
              onClick={handleCheck}
              className={`text-xs font-bold cursor-pointer transition-colors mt-0.5 ${
                isCompleted
                  ? 'line-through text-rose-900/40 dark:text-rose-200/40'
                  : 'text-rose-950 dark:text-rose-100'
              }`}
            >
              {text}
            </p>
          </div>
        </div>

        {timerSec && (
          <button
            type="button"
            onClick={handleStartTimer}
            className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-white/90 dark:bg-rose-900/60 hover:bg-white dark:hover:bg-rose-900 px-2 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 shadow-2xs transition active:scale-95 cursor-pointer"
            title="Iniciar temporizador deste bloco"
          >
            <Timer className="w-3 h-3 text-rose-600 dark:text-rose-400" />
            <span>{Math.floor(timerSec / 60)} min</span>
          </button>
        )}
      </div>
    </div>
  );
});

CardioBlockCard.displayName = 'CardioBlockCard';
