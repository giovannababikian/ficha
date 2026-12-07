import React, { memo } from 'react';
import { Flame, Trophy, CheckCircle2, ChevronLeft, ChevronRight, Target } from 'lucide-react';
import { DisciplineStats, formatWeekRangeLabel, getMondayOfWeek } from '../utils/weeklyTracking';

interface StreakDashboardProps {
  stats: DisciplineStats;
  viewedWeekStart: string;
  onShiftWeek: (delta: number) => void;
  onJumpToCurrentWeek: () => void;
}

export const StreakDashboard: React.FC<StreakDashboardProps> = memo(({
  stats,
  viewedWeekStart,
  onShiftWeek,
  onJumpToCurrentWeek,
}) => {
  const currentMonday = getMondayOfWeek(new Date());
  const isCurrentWeek = viewedWeekStart === currentMonday;
  const isFutureWeek = viewedWeekStart > currentMonday;
  const weekLabel = formatWeekRangeLabel(viewedWeekStart);

  return (
    <section className="mb-3 rounded-2xl bg-white dark:bg-stone-900/90 border border-stone-200/90 dark:border-stone-800 p-3 shadow-xs">
      {/* Week selector + Weekly progress counter */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onShiftWeek(-1)}
            className="w-6 h-6 flex items-center justify-center rounded-md bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 transition cursor-pointer"
            title="Semana anterior"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onJumpToCurrentWeek}
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold tracking-tight transition cursor-pointer ${
              isCurrentWeek
                ? 'text-stone-900 dark:text-stone-100'
                : 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100'
            }`}
            title={isCurrentWeek ? 'Semana atual' : 'Voltar para semana atual'}
          >
            {weekLabel}
          </button>

          <button
            type="button"
            disabled={isCurrentWeek || isFutureWeek}
            onClick={() => onShiftWeek(1)}
            className="w-6 h-6 flex items-center justify-center rounded-md bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            title="Próxima semana"
            aria-label="Próxima semana"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="text-[11px] font-mono font-bold tabular-nums text-stone-800 dark:text-stone-200">
            {Math.min(stats.weeklyCompleted, stats.weeklyTarget)}/{stats.weeklyTarget}
          </span>
          {stats.extraCompleted > 0 && (
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400">
              +{stats.extraCompleted} extra
            </span>
          )}
          <span className="text-[10px] font-semibold text-stone-400 dark:text-stone-500">
            ({stats.weeklyPercent}%)
          </span>
        </div>
      </div>

      {/* Clean Progress Bar */}
      <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden mb-2.5">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${
            stats.weeklyPercent >= 100
              ? 'bg-emerald-500'
              : 'bg-emerald-600 dark:bg-emerald-500'
          }`}
          style={{ width: `${stats.weeklyPercent}%` }}
        />
      </div>

      {/* Discipline Metrics Row */}
      <div className="grid grid-cols-3 gap-1.5">
        <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 px-2.5 py-1.5 flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
            stats.currentStreak > 0
              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
              : 'bg-stone-200/70 dark:bg-stone-800 text-stone-400'
          }`}>
            <Flame className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black font-mono tabular-nums text-stone-900 dark:text-stone-100 leading-none">
              {stats.currentStreak}
            </div>
            <div className="text-[9px] font-medium text-stone-500 dark:text-stone-400 truncate mt-0.5">
              Seguidos {stats.bestStreak > 0 ? `(Rec ${stats.bestStreak})` : ''}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 px-2.5 py-1.5 flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
            stats.weeklyGoalStreak > 0
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
              : 'bg-stone-200/70 dark:bg-stone-800 text-stone-400'
          }`}>
            <Trophy className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black font-mono tabular-nums text-stone-900 dark:text-stone-100 leading-none">
              {stats.weeklyGoalStreak}
            </div>
            <div className="text-[9px] font-medium text-stone-500 dark:text-stone-400 truncate mt-0.5">
              Sem. 100%
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-800 px-2.5 py-1.5 flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black font-mono tabular-nums text-stone-900 dark:text-stone-100 leading-none">
              {stats.totalSessionsAllTime}
            </div>
            <div className="text-[9px] font-medium text-stone-500 dark:text-stone-400 truncate mt-0.5">
              Total feitos
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Discipline Message */}
      <p className="text-[10px] font-medium text-stone-500 dark:text-stone-400 mt-2 text-center">
        {stats.disciplineMessage}
      </p>
    </section>
  );
});

StreakDashboard.displayName = 'StreakDashboard';
