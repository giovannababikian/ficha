import React, { memo, useCallback } from 'react';
import { Check, Timer, Flame } from 'lucide-react';
import { CardioOption } from '../types/workout';
import { sounds } from '../utils/audio';
import { timerService } from '../utils/timerService';

interface CardioOptionsCardProps {
  dayId: string;
  options: CardioOption[];
  selectedOptionId?: string;
  isCompleted: boolean;
  onSelectOption: (dayId: string, optionId: string) => void;
  onToggleCheck: (checkId: string) => void;
}

export const CardioOptionsCard: React.FC<CardioOptionsCardProps> = memo(({
  dayId,
  options,
  selectedOptionId,
  isCompleted,
  onSelectOption,
  onToggleCheck,
}) => {
  const activeOption = options.find(o => o.id === selectedOptionId) || options[0];
  const checkId = `cardio_${dayId}`;

  const handleToggle = useCallback(() => {
    onToggleCheck(checkId);
    sounds.playCheck();
  }, [checkId, onToggleCheck]);

  const handleStartTimer = (e: React.MouseEvent, opt: CardioOption) => {
    e.stopPropagation();
    if (opt.timerSeconds) {
      timerService.start(opt.timerSeconds, `Corrida: ${opt.label}`);
    }
  };

  return (
    <div
      className={`rounded-xl p-3 border transition-all duration-150 select-none ${
        isCompleted
          ? 'opacity-50 bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/30'
          : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-900/50 shadow-xs'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5 mb-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            onClick={handleToggle}
            className={`w-[1.35rem] h-[1.35rem] rounded-[6px] border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isCompleted
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-stone-800 border-rose-300 dark:border-rose-800 hover:border-rose-500'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
          </button>

          <div>
            <div className="flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-500" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                Corrida na Esteira (Escolha 1)
              </span>
            </div>
          </div>
        </div>

        {activeOption?.timerSeconds && (
          <button
            type="button"
            onClick={e => handleStartTimer(e, activeOption)}
            className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-white dark:bg-rose-900/60 hover:bg-rose-100/80 dark:hover:bg-rose-900 px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-800 shadow-2xs transition active:scale-95 cursor-pointer"
            title="Iniciar cronômetro para este treino de corrida"
          >
            <Timer className="w-3 h-3 text-rose-600 dark:text-rose-400" />
            <span>{Math.floor(activeOption.timerSeconds / 60)} min</span>
          </button>
        )}
      </div>

      {/* Selectable running protocols */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {options.map(opt => {
          const isSelected = activeOption?.id === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSelectOption(dayId, opt.id);
                sounds.playCheck();
              }}
              className={`text-left p-2 rounded-lg border transition cursor-pointer ${
                isSelected
                  ? 'bg-white dark:bg-stone-900 border-rose-400 dark:border-rose-600 shadow-2xs ring-1 ring-rose-300/60 dark:ring-rose-700/50'
                  : 'bg-white/50 dark:bg-stone-900/40 border-rose-200/60 dark:border-rose-900/40 opacity-75 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-bold ${
                    isCompleted ? 'line-through text-stone-400' : 'text-stone-900 dark:text-stone-100'
                  }`}
                >
                  {opt.label}
                </span>
                <span className="text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-950 px-1.5 py-0.5 rounded shrink-0">
                  {opt.volume}
                </span>
              </div>
              {opt.notes && (
                <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                  {opt.notes}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

CardioOptionsCard.displayName = 'CardioOptionsCard';
