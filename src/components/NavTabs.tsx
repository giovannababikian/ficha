import React, { memo } from 'react';
import { Check } from 'lucide-react';
import { DayKey, WorkoutDay } from '../types/workout';

interface NavTabsProps {
  days: WorkoutDay[];
  activeDay: DayKey;
  todayDayId?: DayKey;
  onSelectDay: (day: DayKey) => void;
  completedDays: Record<DayKey, boolean>;
  progressByDay: Record<DayKey, { completed: number; total: number }>;
  customizedDays?: Record<DayKey, boolean>;
}

function getShortTag(day: WorkoutDay): string {
  if (day.isRestDay) return 'OFF';
  if (day.isExtra) return 'EXTRA';
  const sub = day.subtitle.toLowerCase();
  if (sub.includes('fullbody a')) return 'FB A';
  if (sub.includes('fullbody b')) return 'FB B';
  if (sub.includes('fullbody c')) return 'FB C';
  if (sub.includes('corrida')) return 'CORR';
  if (day.scheduleTime) return day.scheduleTime;
  return day.subtitle.slice(0, 4).toUpperCase();
}

export const NavTabs: React.FC<NavTabsProps> = memo(({
  days,
  activeDay,
  todayDayId,
  onSelectDay,
  completedDays,
  progressByDay,
  customizedDays,
}) => {
  const gridColsClass =
    days.length === 7
      ? 'grid-cols-7'
      : days.length === 6
      ? 'grid-cols-6'
      : days.length === 5
      ? 'grid-cols-5'
      : days.length === 4
      ? 'grid-cols-4'
      : days.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-2';

  return (
    <nav
      className={`grid ${gridColsClass} gap-1 bg-stone-200/70 dark:bg-stone-900/90 p-1 rounded-xl mb-3 text-center border border-stone-200/50 dark:border-stone-800`}
    >
      {days.map(day => {
        const isActive = activeDay === day.id;
        const isDone = completedDays[day.id];
        const isToday = todayDayId === day.id;
        const isCustom = Boolean(customizedDays?.[day.id]);
        const progress = progressByDay[day.id] || { completed: 0, total: day.exercises.length };
        const shortTag = getShortTag(day);

        let buttonClasses =
          'relative py-2 px-0.5 rounded-lg text-xs transition-all duration-150 text-center select-none cursor-pointer flex flex-col items-center justify-center ';

        if (isDone) {
          buttonClasses += isActive
            ? 'bg-emerald-600 text-white font-bold shadow-sm ring-2 ring-emerald-400/70'
            : 'bg-emerald-600/95 text-white font-semibold hover:bg-emerald-500 shadow-xs';
        } else if (isActive) {
          buttonClasses +=
            'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-50 shadow-sm font-bold border border-stone-200/80 dark:border-stone-700';
        } else if (day.isRestDay) {
          buttonClasses +=
            'text-stone-400 dark:text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 font-medium hover:bg-stone-200/40 dark:hover:bg-stone-800/40';
        } else {
          buttonClasses +=
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium hover:bg-stone-200/50 dark:hover:bg-stone-800/50';
        }

        return (
          <button
            key={day.id}
            type="button"
            onClick={() => onSelectDay(day.id)}
            className={buttonClasses}
            title={`${day.label} - ${day.subtitle}${isCustom ? ' (Ajustado)' : ''}`}
          >
            {/* Subtle today dot indicator */}
            {isToday && (
              <span
                className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                  isDone ? 'bg-white' : 'bg-emerald-500'
                }`}
                title="Hoje"
              />
            )}

            {/* Subtle customized swap dot on left */}
            {isCustom && !isToday && (
              <span
                className={`absolute top-1 left-1 w-1 h-1 rounded-full ${
                  isDone ? 'bg-emerald-200' : 'bg-amber-500'
                }`}
                title="Treino ajustado"
              />
            )}

            <div className="flex items-center justify-center gap-0.5">
              <span className="tracking-tight uppercase text-[10px] font-bold">{day.label}</span>
              {isDone && <Check className="w-2.5 h-2.5 stroke-[3] text-white shrink-0" />}
            </div>

            <div className="flex flex-col items-center justify-center mt-0.5">
              <span
                className={`text-[8px] font-semibold tracking-tight leading-none ${
                  isDone
                    ? 'text-emerald-100'
                    : isActive
                    ? day.isRestDay
                      ? 'text-stone-500 dark:text-stone-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                    : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                {shortTag}
              </span>

              {!day.isRestDay && progress.total > 0 && progress.completed > 0 && (
                <span
                  className={`text-[8px] font-mono tabular-nums mt-0.5 leading-none ${
                    isDone
                      ? 'text-emerald-100 font-semibold'
                      : progress.completed === progress.total
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-stone-400 dark:text-stone-500'
                  }`}
                >
                  {progress.completed}/{progress.total}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </nav>
  );
});

NavTabs.displayName = 'NavTabs';
