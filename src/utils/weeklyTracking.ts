import {
  WorkoutProgram,
  WorkoutDay,
  WeeklyTrackingState,
  DayCompletionRecord,
  WorkoutHistoryEntry,
} from '../types/workout';

const WEEKDAY_ORDER = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

/**
 * Returns the Monday YYYY-MM-DD of the week containing `date`.
 */
export function getMondayOfWeek(date: Date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
  const day = copy.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  return formatLocalDate(copy);
}

export function shiftWeekStart(weekStartStr: string, deltaWeeks: number): string {
  const monday = parseLocalDate(weekStartStr);
  monday.setDate(monday.getDate() + deltaWeeks * 7);
  return formatLocalDate(monday);
}

export function getDateForDayIndex(weekStartStr: string, dayOffsetFromMonday: number): string {
  const monday = parseLocalDate(weekStartStr);
  monday.setDate(monday.getDate() + dayOffsetFromMonday);
  return formatLocalDate(monday);
}

export function getTodayWeekdayId(date: Date = new Date()): string {
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon...
  const map: Record<number, string> = {
    1: 'seg',
    2: 'ter',
    3: 'qua',
    4: 'qui',
    5: 'sex',
    6: 'sab',
    0: 'dom',
  };
  return map[jsDay] || 'seg';
}

export function formatWeekRangeLabel(weekStartStr: string): string {
  const currentWeekStart = getMondayOfWeek(new Date());
  if (weekStartStr === currentWeekStart) {
    return 'Semana Atual';
  }
  const prevWeekStart = shiftWeekStart(currentWeekStart, -1);
  if (weekStartStr === prevWeekStart) {
    return 'Semana Passada';
  }

  const start = parseLocalDate(weekStartStr);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = start.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const endMonth = end.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

  if (start.getMonth() === end.getMonth()) {
    return `${startDay}–${endDay} ${endMonth}`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}

function getWeekStorageKey(userPrefix: string, programId: string, weekStart: string): string {
  return `${userPrefix}week_${programId}_${weekStart}`;
}

export function getEmptyWeeklyState(weekStart: string): WeeklyTrackingState {
  return {
    weekStart,
    checkedItems: {},
    selectedCardioOption: {},
    completedDays: {},
  };
}

export function loadWeeklyState(
  userPrefix: string,
  programId: string,
  weekStart: string
): WeeklyTrackingState {
  if (!userPrefix || !programId) return getEmptyWeeklyState(weekStart);
  try {
    const raw = localStorage.getItem(getWeekStorageKey(userPrefix, programId, weekStart));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        weekStart,
        checkedItems: parsed.checkedItems || {},
        selectedCardioOption: parsed.selectedCardioOption || {},
        completedDays: parsed.completedDays || {},
      };
    }
  } catch {
    // ignore parse errors
  }
  return getEmptyWeeklyState(weekStart);
}

export function saveWeeklyState(
  userPrefix: string,
  programId: string,
  state: WeeklyTrackingState
): void {
  if (!userPrefix || !programId) return;
  try {
    localStorage.setItem(
      getWeekStorageKey(userPrefix, programId, state.weekStart),
      JSON.stringify(state)
    );
  } catch {
    // ignore quota errors
  }
}

export function loadAllSavedWeeksForProgram(
  userPrefix: string,
  programId: string
): WeeklyTrackingState[] {
  const prefix = `${userPrefix}week_${programId}_`;
  const weeks: WeeklyTrackingState[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.weekStart) {
            weeks.push({
              weekStart: parsed.weekStart,
              checkedItems: parsed.checkedItems || {},
              selectedCardioOption: parsed.selectedCardioOption || {},
              completedDays: parsed.completedDays || {},
            });
          }
        }
      }
    }
  } catch {
    // ignore
  }
  weeks.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  return weeks;
}

export function getDayIndexInWeek(day: WorkoutDay, fallbackIndex: number): number {
  const idLower = day.id.toLowerCase();
  const labelLower = day.label.toLowerCase().slice(0, 3);
  const idxById = WEEKDAY_ORDER.indexOf(idLower);
  if (idxById !== -1) return idxById;
  const idxByLabel = WEEKDAY_ORDER.indexOf(labelLower);
  if (idxByLabel !== -1) return idxByLabel;
  return fallbackIndex;
}

export interface DisciplineStats {
  weeklyCompleted: number;
  weeklyTarget: number;
  weeklyPercent: number;
  currentStreak: number; // consecutive scheduled training sessions
  bestStreak: number; // best consecutive sessions ever
  weeklyGoalStreak: number; // consecutive weeks hitting weeklyTarget
  totalSessionsAllTime: number;
  disciplineMessage: string;
}

export function calculateDisciplineStats(
  userPrefix: string,
  program: WorkoutProgram,
  viewedWeekStart: string,
  viewedWeekState: WeeklyTrackingState,
  historyList: WorkoutHistoryEntry[]
): DisciplineStats {
  const trainingDays = program.days.filter(d => !d.isRestDay);
  const weeklyTarget = Math.max(1, trainingDays.length);

  const weeklyCompleted = trainingDays.reduce((acc, d) => {
    return acc + (viewedWeekState.completedDays[d.id] ? 1 : 0);
  }, 0);
  const weeklyPercent = Math.min(100, Math.round((weeklyCompleted / weeklyTarget) * 100));

  // Build map of all weeks saved for this program, overriding viewedWeekStart with live state
  const allWeeks = loadAllSavedWeeksForProgram(userPrefix, program.id);
  const weekMap = new Map<string, WeeklyTrackingState>();
  allWeeks.forEach(w => weekMap.set(w.weekStart, w));
  weekMap.set(viewedWeekStart, viewedWeekState);

  const todayStr = formatLocalDate(new Date());
  const currentMonday = getMondayOfWeek(new Date());

  // Make sure current week is in the map so we evaluate up to today
  if (!weekMap.has(currentMonday)) {
    weekMap.set(currentMonday, loadWeeklyState(userPrefix, program.id, currentMonday));
  }

  // Sort weeks chronologically
  const sortedWeekStarts = Array.from(weekMap.keys()).sort();

  // 1. Compute consecutive scheduled training sessions streak & best streak
  // Walk through every scheduled training day across recorded weeks from earliest to currentMonday
  const scheduledSlots: { dateStr: string; done: boolean }[] = [];

  if (sortedWeekStarts.length > 0) {
    // Only fill weeks between earliest recorded activity and currentMonday (capped at 52 weeks for speed)
    const firstRecorded = sortedWeekStarts[0];
    let cursor = firstRecorded <= currentMonday ? firstRecorded : currentMonday;
    let safetyCounter = 0;

    while (cursor <= currentMonday && safetyCounter < 54) {
      const wState = weekMap.get(cursor) || getEmptyWeeklyState(cursor);
      const daySlotsForWeek: { dateStr: string; done: boolean }[] = [];

      program.days.forEach((day, idx) => {
        if (day.isRestDay) return;
        const offset = getDayIndexInWeek(day, idx);
        const dateStr = getDateForDayIndex(cursor, offset);
        if (dateStr <= todayStr) {
          daySlotsForWeek.push({
            dateStr,
            done: Boolean(wState.completedDays[day.id]),
          });
        }
      });

      daySlotsForWeek.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
      scheduledSlots.push(...daySlotsForWeek);

      cursor = shiftWeekStart(cursor, 1);
      safetyCounter++;
    }
  }

  let running = 0;
  let bestStreak = 0;
  for (let i = 0; i < scheduledSlots.length; i++) {
    const slot = scheduledSlots[i];
    if (slot.done) {
      running++;
      if (running > bestStreak) bestStreak = running;
    } else {
      // Today's workout doesn't break the streak until the day ends
      if (slot.dateStr === todayStr) {
        continue;
      }
      running = 0;
    }
  }

  const currentStreak = running;

  // 2. Weekly goal streak (consecutive weeks hitting 100% of weeklyTarget, counting backwards from last finished week + current week if already 100%)
  let weeklyGoalStreak = 0;
  const currentWeekState = weekMap.get(currentMonday);
  const currentWeekDoneCount = trainingDays.reduce(
    (acc, d) => acc + (currentWeekState?.completedDays[d.id] ? 1 : 0),
    0
  );
  if (currentWeekDoneCount >= weeklyTarget) {
    weeklyGoalStreak++;
  }

  let checkWeek = shiftWeekStart(currentMonday, -1);
  let weekSafety = 0;
  while (weekSafety < 52) {
    const wState = weekMap.get(checkWeek);
    if (!wState) break;
    const count = trainingDays.reduce(
      (acc, d) => acc + (wState.completedDays[d.id] ? 1 : 0),
      0
    );
    if (count >= weeklyTarget) {
      weeklyGoalStreak++;
      checkWeek = shiftWeekStart(checkWeek, -1);
      weekSafety++;
    } else {
      break;
    }
  }

  // 3. Total completed sessions across all saved weeks (or history fallback)
  let totalFromWeeks = 0;
  weekMap.forEach(w => {
    Object.values(w.completedDays).forEach(rec => {
      if (rec && !rec.isRestDay) totalFromWeeks++;
    });
  });
  const totalSessionsAllTime = Math.max(totalFromWeeks, historyList.length);

  // 4. Motivational message
  let disciplineMessage = 'Constância diária constrói resultado.';
  if (weeklyCompleted >= weeklyTarget) {
    disciplineMessage = 'Meta semanal 100% cumprida. Excelente disciplina!';
  } else if (weeklyTarget - weeklyCompleted === 1) {
    disciplineMessage = 'Falta só 1 treino para fechar a semana com 100%.';
  } else if (currentStreak >= 5) {
    disciplineMessage = `Ritmo forte: ${currentStreak} treinos seguidos sem falhar.`;
  } else if (weeklyCompleted > 0) {
    disciplineMessage = `${weeklyCompleted} de ${weeklyTarget} treinos concluídos na semana.`;
  }

  return {
    weeklyCompleted,
    weeklyTarget,
    weeklyPercent,
    currentStreak,
    bestStreak,
    weeklyGoalStreak,
    totalSessionsAllTime,
    disciplineMessage,
  };
}

/**
 * Saves previous recorded weight for exercises of a day when workout is marked completed,
 * enabling progression badges (+2–5%) on the next session.
 */
export function snapshotPreviousWeightsForDay(
  userPrefix: string,
  programId: string,
  day: WorkoutDay,
  weightsMap: Record<string, string>
): void {
  if (!userPrefix || !programId) return;
  try {
    day.exercises.forEach(ex => {
      const w = weightsMap[ex.id]?.trim();
      if (w) {
        localStorage.setItem(`${userPrefix}${programId}_${ex.id}_prev_w`, w);
      }
    });
  } catch {
    // ignore
  }
}

export function loadPreviousWeightsForProgram(
  userPrefix: string,
  program: WorkoutProgram
): Record<string, string> {
  const prevMap: Record<string, string> = {};
  if (!userPrefix || !program) return prevMap;
  try {
    program.days.forEach(day => {
      day.exercises.forEach(ex => {
        const w = localStorage.getItem(`${userPrefix}${program.id}_${ex.id}_prev_w`);
        if (w) prevMap[ex.id] = w;
      });
    });
  } catch {
    // ignore
  }
  return prevMap;
}
