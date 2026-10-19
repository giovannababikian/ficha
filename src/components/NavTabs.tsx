import React from 'react';
import { Check } from 'lucide-react';
import { DayKey, WorkoutDay } from '../types/workout';

interface NavTabsProps {
  days: WorkoutDay[];
  activeDay: DayKey;
  onSelectDay: (day: DayKey) => void;
  completedDays: Record<DayKey, boolean>;
  progressByDay: Record<DayKey, { completed: number; total: number }>;
}

export const NavTabs: React.FC<NavTabsProps> = ({
  days,
  activeDay,
  onSelectDay,
  completedDays,
  progressByDay,
}) => {
  // Dynamically adapt layout depending on the number of days in the sheet
  const getNavContainerClass = () => {
    const base = 'bg-stone-200/70 dark:bg-stone-900/90 p-1.5 rounded-xl mb-4 text-center border border-stone-200/50 dark:border-stone-800 ';
    if (days.length === 2) return base + 'grid grid-cols-2 gap-1.5';
    if (days.length === 3) return base + 'grid grid-cols-3 gap-1.5';
    if (days.length === 4) return base + 'grid grid-cols-4 gap-1';
    // 5 or more days: smooth horizontal scrollable tabs
    return base + 'flex gap-1.5 overflow-x-auto pb-1';
  };

  return (
    <nav className={getNavContainerClass()}>
      {days.map(day => {
        const isActive = activeDay === day.id;
        const isDone = completedDays[day.id];
        const progress = progressByDay[day.id] || { completed: 0, total: day.exercises.length };

        let buttonClasses = 'relative py-2 px-1 rounded-lg text-xs transition-all duration-150 text-center select-none cursor-pointer ';
        if (days.length >= 5) {
          buttonClasses += 'min-w-[80px] shrink-0 ';
        }

        if (isDone) {
          // When workout is finished, the entire box turns sport emerald
          buttonClasses += isActive
            ? 'bg-emerald-600 text-white font-bold shadow-sm ring-2 ring-emerald-400/60'
            : 'bg-emerald-600/95 text-white font-semibold hover:bg-emerald-500 shadow-xs';
        } else if (isActive) {
          buttonClasses += 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-50 shadow-sm font-bold border border-stone-200/80 dark:border-stone-700';
        } else {
          buttonClasses += 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 font-medium hover:bg-stone-200/50 dark:hover:bg-stone-800/50';
        }

        return (
          <button
            key={day.id}
            onClick={() => onSelectDay(day.id)}
            className={buttonClasses}
          >
            <div className="flex items-center justify-center gap-1">
              <span className="tracking-wide uppercase text-[11px] truncate">{day.label}</span>
              {isDone && (
                <Check className="w-3.5 h-3.5 stroke-[3] text-white shrink-0" />
              )}
            </div>

            <div className="flex items-center justify-center gap-1 mt-0.5">
              <span
                className={`block text-[10px] tracking-tight truncate ${
                  isDone ? 'text-emerald-100 font-normal' : 'opacity-70 font-normal'
                }`}
              >
                {day.subtitle}
              </span>
              {progress.total > 0 && progress.completed > 0 && (
                <span
                  className={`text-[9px] font-mono tabular-nums ${
                    isDone
                      ? 'text-emerald-100 font-semibold'
                      : progress.completed === progress.total
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-stone-400 dark:text-stone-500'
                  }`}
                >
                  ({progress.completed}/{progress.total})
                </span>
              )}
            </div>
          </button>
        );
      })}
    </nav>
  );
};
