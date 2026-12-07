import {
  WorkoutProgram,
  WorkoutDay,
  WeeklyTrackingState,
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
    dayAssignments: {},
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
        dayAssignments: parsed.dayAssignments || {},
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
              dayAssignments: parsed.dayAssignments || {},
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

/**
 * Resolves checkbox state scoped by weekday slot (with fallback to unprefixed legacy key
 * when the weekday has not been reassigned).
 */
export function isItemChecked(
  weeklyState: WeeklyTrackingState,
  dayId: string,
  itemId: string
): boolean {
  const scopedKey = `${dayId}::${itemId}`;
  if (scopedKey in weeklyState.checkedItems) {
    return Boolean(weeklyState.checkedItems[scopedKey]);
  }
  const hasCustomAssignment = Boolean(weeklyState.dayAssignments?.[dayId]);
  if (!hasCustomAssignment && itemId in weeklyState.checkedItems) {
    return Boolean(weeklyState.checkedItems[itemId]);
  }
  return false;
}

export function clearDayCheckedItems(
  checkedItems: Record<string, boolean>,
  day: WorkoutDay
): Record<string, boolean> {
  const next = { ...checkedItems };
  const prefix = `${day.id}::`;
  Object.keys(next).forEach(k => {
    if (k.startsWith(prefix)) delete next[k];
  });
  // Also clear legacy bare keys for this day
  day.exercises.forEach(ex => {
    delete next[ex.id];
  });
  delete next[`cardio_${day.id}`];
  delete next[`warmup_${day.id}`];
  return next;
}

export interface EffectiveDayResult {
  day: WorkoutDay;
  sourceDayId: string | 'off';
  isCustomized: boolean;
}

/**
 * Resolves the effective workout for a weekday slot based on flexible `dayAssignments`.
 */
export function resolveEffectiveDay(
  program: WorkoutProgram,
  baseDay: WorkoutDay,
  weeklyState: WeeklyTrackingState
): EffectiveDayResult {
  const assigned = weeklyState.dayAssignments?.[baseDay.id];

  if (!assigned) {
    return {
      day: baseDay,
      sourceDayId: baseDay.isRestDay ? 'off' : baseDay.id,
      isCustomized: false,
    };
  }

  if (assigned === 'off') {
    return {
      day: {
        id: baseDay.id,
        label: baseDay.label,
        fullDayName: baseDay.fullDayName,
        scheduleTime: baseDay.scheduleTime,
        subtitle: 'Off',
        focus: 'Descanso & Recuperação Muscular',
        isRestDay: true,
        exercises: [],
      },
      sourceDayId: 'off',
      isCustomized: !baseDay.isRestDay,
    };
  }

  const templateDay =
    program.days.find(d => d.id === assigned && !d.isRestDay) ||
    program.extraSessions?.find(d => d.id === assigned);

  if (!templateDay) {
    return {
      day: baseDay,
      sourceDayId: baseDay.isRestDay ? 'off' : baseDay.id,
      isCustomized: false,
    };
  }

  const isSameAsDefault =
    !baseDay.isRestDay &&
    !templateDay.isExtra &&
    (templateDay.id === baseDay.id ||
      templateDay.subtitle.trim().toLowerCase() === baseDay.subtitle.trim().toLowerCase());

  return {
    day: {
      ...templateDay,
      id: baseDay.id,
      label: baseDay.label,
      fullDayName: baseDay.fullDayName,
      scheduleTime: baseDay.scheduleTime ?? templateDay.scheduleTime,
    },
    sourceDayId: templateDay.id,
    isCustomized: !isSameAsDefault,
  };
}

export interface SessionSummary {
  sessionId: string; // canonical template day id
  subtitle: string;
  focus: string;
  exerciseCount: number;
  targetPerWeek: number;
  completedThisWeek: number;
  completedOnDays: string[]; // weekday labels like ['SEG', 'TER']
  allMatchingIds: string[];
  isExtra?: boolean;
}

/**
 * Groups unique non-rest workout sessions in the program (plus user extraSessions)
 * and counts how many times each session has been completed in `weeklyState`.
 */
export function getSessionSummaries(
  program: WorkoutProgram,
  weeklyState: WeeklyTrackingState
): SessionSummary[] {
  const groups = new Map<string, SessionSummary>();

  program.days.forEach(day => {
    if (day.isRestDay) return;
    const key = day.subtitle.trim().toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.targetPerWeek += 1;
      existing.allMatchingIds.push(day.id);
    } else {
      groups.set(key, {
        sessionId: day.id,
        subtitle: day.subtitle,
        focus: day.focus,
        exerciseCount: day.exercises.length,
        targetPerWeek: 1,
        completedThisWeek: 0,
        completedOnDays: [],
        allMatchingIds: [day.id],
        isExtra: false,
      });
    }
  });

  // Add user-created Extra Sessions
  (program.extraSessions || []).forEach(extra => {
    const key = `extra::${extra.id}`;
    groups.set(key, {
      sessionId: extra.id,
      subtitle: extra.subtitle,
      focus: extra.focus,
      exerciseCount: extra.exercises.length,
      targetPerWeek: 0,
      completedThisWeek: 0,
      completedOnDays: [],
      allMatchingIds: [extra.id],
      isExtra: true,
    });
  });

  // Count completions across effective days in this week
  program.days.forEach(baseDay => {
    const completion = weeklyState.completedDays[baseDay.id];
    if (!completion || completion.isRestDay) return;

    const resolved = resolveEffectiveDay(program, baseDay, weeklyState);
    if (resolved.day.isRestDay) return;

    if (resolved.day.isExtra) {
      const extraKey = `extra::${resolved.sourceDayId}`;
      const extraSummary = groups.get(extraKey);
      if (extraSummary) {
        extraSummary.completedThisWeek += 1;
        extraSummary.completedOnDays.push(baseDay.label);
      }
      return;
    }

    const sessionKey = (completion.assignedSessionLabel || resolved.day.subtitle)
      .trim()
      .toLowerCase();
    const summary = groups.get(sessionKey);
    if (summary) {
      summary.completedThisWeek += 1;
      summary.completedOnDays.push(baseDay.label);
    }
  });

  return Array.from(groups.values());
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
  restDaysTarget: number;
  extraCompleted: number;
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
  const baselineTrainingDays = program.days.filter(d => !d.isRestDay);
  const weeklyTarget = Math.max(1, program.weeklyTarget ?? baselineTrainingDays.length);
  const restDaysTarget = Math.max(0, program.days.length - weeklyTarget);

  // Count completed non-rest effective days in viewedWeekState
  const weeklyCompleted = program.days.reduce((acc, baseDay) => {
    const resolved = resolveEffectiveDay(program, baseDay, viewedWeekState);
    if (resolved.day.isRestDay) return acc;
    return acc + (viewedWeekState.completedDays[baseDay.id] ? 1 : 0);
  }, 0);

  const extraCompleted = Math.max(0, weeklyCompleted - weeklyTarget);
  const weeklyPercent = Math.min(100, Math.round((weeklyCompleted / weeklyTarget) * 100));

  // Build map of all weeks saved for this program, overriding viewedWeekStart with live state
  const allWeeks = loadAllSavedWeeksForProgram(userPrefix, program.id);
  const weekMap = new Map<string, WeeklyTrackingState>();
  allWeeks.forEach(w => weekMap.set(w.weekStart, w));
  weekMap.set(viewedWeekStart, viewedWeekState);

  const todayStr = formatLocalDate(new Date());
  const currentMonday = getMondayOfWeek(new Date());

  if (!weekMap.has(currentMonday)) {
    weekMap.set(currentMonday, loadWeeklyState(userPrefix, program.id, currentMonday));
  }

  const sortedWeekStarts = Array.from(weekMap.keys()).sort();

  // 1. Compute consecutive scheduled training sessions streak & best streak
  // Respects flexible Off days and optional Extra workouts!
  const scheduledSlots: { dateStr: string; done: boolean; isExtra?: boolean }[] = [];

  if (sortedWeekStarts.length > 0) {
    const firstRecorded = sortedWeekStarts[0];
    let cursor = firstRecorded <= currentMonday ? firstRecorded : currentMonday;
    let safetyCounter = 0;

    while (cursor <= currentMonday && safetyCounter < 54) {
      const wState = weekMap.get(cursor) || getEmptyWeeklyState(cursor);
      const daySlotsForWeek: { dateStr: string; done: boolean; isExtra?: boolean }[] = [];

      program.days.forEach((baseDay, idx) => {
        const resolved = resolveEffectiveDay(program, baseDay, wState);
        if (resolved.day.isRestDay) return; // Flexible Off day does not break streak

        const offset = getDayIndexInWeek(baseDay, idx);
        const dateStr = getDateForDayIndex(cursor, offset);
        const isDone = Boolean(wState.completedDays[baseDay.id]);

        // Unfinished optional extra workouts don't break streaks
        if (resolved.day.isExtra && !isDone) return;

        if (dateStr <= todayStr) {
          daySlotsForWeek.push({
            dateStr,
            done: isDone,
            isExtra: resolved.day.isExtra,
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
      if (slot.dateStr === todayStr) {
        continue;
      }
      running = 0;
    }
  }

  const currentStreak = running;

  // 2. Weekly goal streak
  const countWeekCompleted = (wState?: WeeklyTrackingState) => {
    if (!wState) return 0;
    return program.days.reduce((acc, baseDay) => {
      const resolved = resolveEffectiveDay(program, baseDay, wState);
      if (resolved.day.isRestDay) return acc;
      return acc + (wState.completedDays[baseDay.id] ? 1 : 0);
    }, 0);
  };

  let weeklyGoalStreak = 0;
  if (countWeekCompleted(weekMap.get(currentMonday)) >= weeklyTarget) {
    weeklyGoalStreak++;
  }

  let checkWeek = shiftWeekStart(currentMonday, -1);
  let weekSafety = 0;
  while (weekSafety < 52) {
    const wState = weekMap.get(checkWeek);
    if (!wState) break;
    if (countWeekCompleted(wState) >= weeklyTarget) {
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
  let disciplineMessage = `Plano: ${weeklyTarget} treinos e ${restDaysTarget} day off na semana.`;
  if (extraCompleted > 0) {
    disciplineMessage = `Meta ${weeklyTarget}/${weeklyTarget} batida + ${extraCompleted} treino extra!`;
  } else if (weeklyCompleted >= weeklyTarget) {
    disciplineMessage = `Meta ${weeklyTarget}/${weeklyTarget} cumprida com ${restDaysTarget} day off!`;
  } else if (weeklyTarget - weeklyCompleted === 1) {
    disciplineMessage = 'Falta só 1 treino para fechar a meta semanal (100%).';
  } else if (currentStreak >= 5) {
    disciplineMessage = `Ritmo forte: ${currentStreak} treinos seguidos sem falhar.`;
  } else if (weeklyCompleted > 0) {
    disciplineMessage = `${weeklyCompleted} de ${weeklyTarget} treinos concluídos na semana.`;
  }

  return {
    weeklyCompleted,
    weeklyTarget,
    restDaysTarget,
    extraCompleted,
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
    const allDays = [...program.days, ...(program.extraSessions || [])];
    allDays.forEach(day => {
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
