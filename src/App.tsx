import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  WorkoutDay,
  WorkoutProgram,
  DayKey,
  WeeklyTrackingState,
  Exercise,
} from './types/workout';
import { DEFAULT_PROGRAM } from './data/workouts';
import { UserSession } from './types/auth';
import { getActiveSession, setActiveSession, getUserStoragePrefix } from './utils/authStorage';
import {
  getUserPrograms,
  saveUserPrograms,
  getActiveProgramId,
  setActiveProgramId,
} from './utils/workoutStorage';
import {
  getMondayOfWeek,
  shiftWeekStart,
  getTodayWeekdayId,
  formatLocalDate,
  getDateForDayIndex,
  getDayIndexInWeek,
  loadWeeklyState,
  saveWeeklyState,
  getEmptyWeeklyState,
  calculateDisciplineStats,
  snapshotPreviousWeightsForDay,
  loadPreviousWeightsForProgram,
  isItemChecked,
  clearDayCheckedItems,
  resolveEffectiveDay,
  getSessionSummaries,
} from './utils/weeklyTracking';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { StreakDashboard } from './components/StreakDashboard';
import { NavTabs } from './components/NavTabs';
import { DaySessionSelector } from './components/DaySessionSelector';
import { ExerciseCard } from './components/ExerciseCard';
import { ExerciseEditorCard } from './components/ExerciseEditorCard';
import { CardioBlockCard } from './components/CardioBlockCard';
import { CardioOptionsCard } from './components/CardioOptionsCard';
import { RestDayCard } from './components/RestDayCard';
import { RestTimerFloat } from './components/RestTimerFloat';
import { WorkoutHistorySection, HistoryItem } from './components/WorkoutHistorySection';
import { ProgramsManagerModal } from './components/ProgramsManagerModal';
import { ImportWorkoutModal } from './components/ImportWorkoutModal';
import { sounds } from './utils/audio';
import {
  Check,
  CheckCircle2,
  RotateCcw,
  Clock,
  Info,
  Filter,
  Flame,
  Timer,
  ShieldAlert,
  Utensils,
  Pencil,
  Plus,
} from 'lucide-react';
import { timerService } from './utils/timerService';

function getDayIdForToday(days: WorkoutDay[]): DayKey {
  const todayId = getTodayWeekdayId();
  return days.some(d => d.id === todayId) ? todayId : (days[0]?.id || 'seg');
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(getActiveSession);

  // Per-user storage prefix
  const userPrefix = useMemo(() => {
    return currentUser ? getUserStoragePrefix(currentUser.username) : '';
  }, [currentUser]);

  // Workout Programs state
  const [programs, setPrograms] = useState<WorkoutProgram[]>([DEFAULT_PROGRAM]);
  const [activeProgramId, setActiveProgramIdState] = useState<string>(DEFAULT_PROGRAM.id);

  // Weekly tracking state
  const [viewedWeekStart, setViewedWeekStart] = useState<string>(() => getMondayOfWeek(new Date()));
  const [weeklyState, setWeeklyState] = useState<WeeklyTrackingState>(() =>
    getEmptyWeeklyState(getMondayOfWeek(new Date()))
  );

  const [activeDayKey, setActiveDayKey] = useState<DayKey>(() => getTodayWeekdayId());
  const [weightsMap, setWeightsMap] = useState<Record<string, string>>({});
  const [prevWeightsMap, setPrevWeightsMap] = useState<Record<string, string>>({});

  // Short version (1h–1h15, skip * items), guidelines drawer, and inline manual exercise editor
  const [hideOptional, setHideOptional] = useState<boolean>(false);
  const [showGuidelines, setShowGuidelines] = useState<boolean>(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('minimal_gym_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isProgramManagerOpen, setIsProgramManagerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);

  // Sync dark class on html root
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('minimal_gym_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('minimal_gym_theme', 'light');
    }
  }, [isDark]);

  // Load user programs and migrate old default program if absent (never overwriting user edits to current default)
  useEffect(() => {
    if (!currentUser || !userPrefix) return;

    let userProgs = getUserPrograms(userPrefix);
    const oldDefaultIds = ['ficha_padrao_a_b_core', 'treino_da_semana_2026'];
    const hasOldDefault = userProgs.some(p => oldDefaultIds.includes(p.id));
    const hasNewDefault = userProgs.some(p => p.id === DEFAULT_PROGRAM.id);

    if (hasOldDefault || !hasNewDefault) {
      const customProgs = userProgs.filter(
        p => !oldDefaultIds.includes(p.id) && p.id !== DEFAULT_PROGRAM.id
      );
      userProgs = [DEFAULT_PROGRAM, ...customProgs];
      saveUserPrograms(userPrefix, userProgs);
      setActiveProgramId(userPrefix, DEFAULT_PROGRAM.id);
    } else {
      const migrationKey = `${userPrefix}migrated_4_3_v1`;
      let alreadyMigrated = false;
      try {
        alreadyMigrated = localStorage.getItem(migrationKey) === '1';
      } catch {
        alreadyMigrated = true;
      }

      if (!alreadyMigrated) {
        const defaultSab = DEFAULT_PROGRAM.days.find(d => d.id === 'sab');
        userProgs = userProgs.map(prog => {
          if (prog.id !== DEFAULT_PROGRAM.id) return prog;
          return {
            ...prog,
            weeklyTarget: DEFAULT_PROGRAM.weeklyTarget ?? 4,
            extraSessions: prog.extraSessions || [],
            days: prog.days.map(d => (d.id === 'sab' && defaultSab ? defaultSab : d)),
          };
        });
        saveUserPrograms(userPrefix, userProgs);
        try {
          localStorage.setItem(migrationKey, '1');
        } catch {
          // ignore
        }
      }
    }

    setPrograms(userProgs);
    const activeId = getActiveProgramId(userPrefix, userProgs);
    setActiveProgramIdState(activeId);
  }, [currentUser, userPrefix]);

  // Current active program object
  const currentProgram = useMemo(() => {
    return programs.find(p => p.id === activeProgramId) || programs[0] || DEFAULT_PROGRAM;
  }, [programs, activeProgramId]);

  // Ensure activeDayKey belongs to currentProgram
  useEffect(() => {
    if (!currentProgram.days || currentProgram.days.length === 0) return;
    const exists = currentProgram.days.some(d => d.id === activeDayKey);
    if (!exists) {
      setActiveDayKey(getDayIdForToday(currentProgram.days));
    }
  }, [currentProgram, activeDayKey]);

  // Load weekly state, exercise weights, previous weights, and workout history
  useEffect(() => {
    if (!currentUser || !userPrefix || !currentProgram) return;

    const loadedWeek = loadWeeklyState(userPrefix, currentProgram.id, viewedWeekStart);
    setWeeklyState(loadedWeek);

    const newWeights: Record<string, string> = {};
    const allProgramDays = [...currentProgram.days, ...(currentProgram.extraSessions || [])];
    allProgramDays.forEach(day => {
      day.exercises.forEach(ex => {
        const progWeightKey = `${userPrefix}${currentProgram.id}_${ex.id}_w`;
        const w = localStorage.getItem(progWeightKey);
        if (w) newWeights[ex.id] = w;
      });
    });
    setWeightsMap(newWeights);
    setPrevWeightsMap(loadPreviousWeightsForProgram(userPrefix, currentProgram));

    let savedHistory: HistoryItem[] = [];
    try {
      const raw = localStorage.getItem(`${userPrefix}history`);
      if (raw) savedHistory = JSON.parse(raw);
    } catch {
      savedHistory = [];
    }
    setHistoryList(savedHistory);
  }, [currentUser, userPrefix, currentProgram, viewedWeekStart]);

  const persistWeeklyState = useCallback(
    (updater: (prev: WeeklyTrackingState) => WeeklyTrackingState) => {
      setWeeklyState(prev => {
        const next = updater(prev);
        if (userPrefix && currentProgram) {
          saveWeeklyState(userPrefix, currentProgram.id, next);
        }
        return next;
      });
    },
    [userPrefix, currentProgram]
  );

  // Resolve all days of currentProgram for the viewed week (honoring flexible dayAssignments)
  const resolvedDaysList = useMemo(() => {
    return currentProgram.days.map(baseDay => ({
      baseDay,
      ...resolveEffectiveDay(currentProgram, baseDay, weeklyState),
    }));
  }, [currentProgram, weeklyState]);

  const effectiveDays = useMemo(
    () => resolvedDaysList.map(r => r.day),
    [resolvedDaysList]
  );

  const customizedDaysMap = useMemo(() => {
    const map: Record<DayKey, boolean> = {};
    resolvedDaysList.forEach(r => {
      map[r.baseDay.id] = r.isCustomized;
    });
    return map;
  }, [resolvedDaysList]);

  const currentResolved = useMemo(() => {
    return (
      resolvedDaysList.find(r => r.baseDay.id === activeDayKey) ||
      resolvedDaysList[0] || {
        baseDay: currentProgram.days[0],
        day: {
          id: 'seg',
          label: 'SEG',
          subtitle: 'Treino',
          focus: 'Hipertrofia',
          exercises: [],
        } as WorkoutDay,
        sourceDayId: 'seg',
        isCustomized: false,
      }
    );
  }, [resolvedDaysList, activeDayKey, currentProgram.days]);

  const currentWorkout = currentResolved.day;
  const currentSourceDayId = currentResolved.sourceDayId;

  // Weekly session summaries (A, B, C, Corrida + Core) for the flexible DaySessionSelector
  const sessionSummaries = useMemo(
    () => getSessionSummaries(currentProgram, weeklyState),
    [currentProgram, weeklyState]
  );

  const handleSelectProgram = useCallback(
    (programId: string) => {
      if (!userPrefix) return;
      setActiveProgramIdState(programId);
      setActiveProgramId(userPrefix, programId);
      setIsEditMode(false);
      sounds.playCheck();
    },
    [userPrefix]
  );

  const handleSaveNewProgram = useCallback(
    (newProgram: WorkoutProgram) => {
      if (!userPrefix) return;
      setPrograms(prev => {
        const updated = [...prev, newProgram];
        saveUserPrograms(userPrefix, updated);
        return updated;
      });

      setActiveProgramIdState(newProgram.id);
      setActiveProgramId(userPrefix, newProgram.id);
      setIsEditMode(false);
      if (newProgram.days.length > 0) {
        setActiveDayKey(getDayIdForToday(newProgram.days));
      }
      sounds.playTimerDone();
    },
    [userPrefix]
  );

  const handleDeleteProgram = useCallback(
    (programId: string) => {
      if (!userPrefix) return;
      setPrograms(prev => {
        if (prev.length <= 1) return prev;
        const filtered = prev.filter(p => p.id !== programId);
        saveUserPrograms(userPrefix, filtered);

        if (activeProgramId === programId) {
          const nextActiveId = filtered[0]?.id || DEFAULT_PROGRAM.id;
          setActiveProgramIdState(nextActiveId);
          setActiveProgramId(userPrefix, nextActiveId);
        }
        return filtered;
      });
    },
    [userPrefix, activeProgramId]
  );

  const handleAddPreset = useCallback(
    (preset: WorkoutProgram) => {
      if (!userPrefix) return;
      const cloned: WorkoutProgram = {
        ...preset,
        id: `prog_preset_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      handleSaveNewProgram(cloned);
    },
    [userPrefix, handleSaveNewProgram]
  );

  const handleSelectDay = useCallback((day: DayKey) => {
    setActiveDayKey(day);
    setIsEditMode(false);
  }, []);

  // Flexible Day Off & Session Switching for activeDayKey
  const handleAssignDaySession = useCallback(
    (targetSessionId: string | 'off') => {
      const baseDay = currentResolved.baseDay;
      if (!baseDay) return;

      const defaultAssignment = baseDay.isRestDay ? 'off' : baseDay.id;
      const isBackToDefault =
        targetSessionId === defaultAssignment ||
        (targetSessionId !== 'off' &&
          !baseDay.isRestDay &&
          currentProgram.days.find(d => d.id === targetSessionId)?.subtitle.trim().toLowerCase() ===
            baseDay.subtitle.trim().toLowerCase());

      persistWeeklyState(prev => {
        const nextAssignments = { ...(prev.dayAssignments || {}) };
        if (isBackToDefault) {
          delete nextAssignments[activeDayKey];
        } else {
          nextAssignments[activeDayKey] = targetSessionId;
        }

        // Clear checks & completion of the previous session on this weekday
        const nextChecked = clearDayCheckedItems(prev.checkedItems, currentWorkout);
        const nextCompleted = { ...prev.completedDays };
        delete nextCompleted[activeDayKey];

        return {
          ...prev,
          dayAssignments: nextAssignments,
          checkedItems: nextChecked,
          completedDays: nextCompleted,
        };
      });

      // Remove stale history entry for this weekday slot if reassigned
      if (userPrefix) {
        const historyId = `${currentProgram.id}_${viewedWeekStart}_${activeDayKey}`;
        setHistoryList(prev => {
          const filtered = prev.filter(item => item.id !== historyId);
          if (filtered.length !== prev.length) {
            try {
              localStorage.setItem(`${userPrefix}history`, JSON.stringify(filtered));
            } catch {
              // ignore
            }
          }
          return filtered;
        });
      }

      if (targetSessionId === 'off') {
        setIsEditMode(false);
      }
      sounds.playCheck();
    },
    [
      currentResolved.baseDay,
      currentProgram.days,
      currentProgram.id,
      activeDayKey,
      persistWeeklyState,
      currentWorkout,
      userPrefix,
      viewedWeekStart,
    ]
  );

  const handleResetDayDefault = useCallback(() => {
    const baseDay = currentResolved.baseDay;
    if (!baseDay) return;
    handleAssignDaySession(baseDay.isRestDay ? 'off' : baseDay.id);
  }, [currentResolved.baseDay, handleAssignDaySession]);

  // Create a manual Treino Extra and assign it to the currently selected weekday
  const handleCreateExtraSession = useCallback(
    (title: string, focus: string) => {
      if (!userPrefix || !currentProgram) return;

      const extraId = `extra_${Date.now()}`;
      const newExtra: WorkoutDay = {
        id: extraId,
        label: 'EXTRA',
        subtitle: title,
        focus,
        isExtra: true,
        exercises: [
          {
            id: `${extraId}_ex_1`,
            name: '1. Primeiro Exercício',
            targetSetsReps: '3 × 10–12',
            restSeconds: 60,
            notes: 'Edite os exercícios abaixo à mão.',
            hasWeightInput: true,
            isOptional: false,
          },
        ],
      };

      setPrograms(prevPrograms => {
        const updated = prevPrograms.map(prog => {
          if (prog.id !== currentProgram.id) return prog;
          return {
            ...prog,
            extraSessions: [...(prog.extraSessions || []), newExtra],
          };
        });
        saveUserPrograms(userPrefix, updated);
        return updated;
      });

      persistWeeklyState(prev => {
        const nextAssignments = { ...(prev.dayAssignments || {}), [activeDayKey]: extraId };
        const nextChecked = clearDayCheckedItems(prev.checkedItems, currentWorkout);
        const nextCompleted = { ...prev.completedDays };
        delete nextCompleted[activeDayKey];

        return {
          ...prev,
          dayAssignments: nextAssignments,
          checkedItems: nextChecked,
          completedDays: nextCompleted,
        };
      });

      const historyId = `${currentProgram.id}_${viewedWeekStart}_${activeDayKey}`;
      setHistoryList(prev => {
        const filtered = prev.filter(item => item.id !== historyId);
        if (filtered.length !== prev.length) {
          try {
            localStorage.setItem(`${userPrefix}history`, JSON.stringify(filtered));
          } catch {
            // ignore
          }
        }
        return filtered;
      });

      setIsEditMode(true);
      sounds.playCheck();
    },
    [userPrefix, currentProgram, activeDayKey, persistWeeklyState, currentWorkout, viewedWeekStart]
  );

  // Delete a custom Treino Extra template and unassign it from any weekday in the current week
  const handleDeleteExtraSession = useCallback(
    (extraSessionId: string) => {
      if (!userPrefix || !currentProgram) return;

      setPrograms(prevPrograms => {
        const updated = prevPrograms.map(prog => {
          if (prog.id !== currentProgram.id) return prog;
          return {
            ...prog,
            extraSessions: (prog.extraSessions || []).filter(ex => ex.id !== extraSessionId),
          };
        });
        saveUserPrograms(userPrefix, updated);
        return updated;
      });

      persistWeeklyState(prev => {
        const nextAssignments = { ...(prev.dayAssignments || {}) };
        let nextChecked = { ...prev.checkedItems };
        const nextCompleted = { ...prev.completedDays };

        Object.entries(nextAssignments).forEach(([dayKey, assignedId]) => {
          if (assignedId === extraSessionId) {
            delete nextAssignments[dayKey];
            delete nextCompleted[dayKey];
            const prefix = `${dayKey}::`;
            Object.keys(nextChecked).forEach(k => {
              if (k.startsWith(prefix)) delete nextChecked[k];
            });
          }
        });

        return {
          ...prev,
          dayAssignments: nextAssignments,
          checkedItems: nextChecked,
          completedDays: nextCompleted,
        };
      });

      if (currentSourceDayId === extraSessionId) {
        setIsEditMode(false);
      }
      sounds.playCheck();
    },
    [userPrefix, currentProgram, persistWeeklyState, currentSourceDayId]
  );

  // Scoped Checkboxes per weekday slot
  const handleToggleCheck = useCallback(
    (itemId: string) => {
      persistWeeklyState(prev => {
        const currentlyChecked = isItemChecked(prev, activeDayKey, itemId);
        const nextChecked = { ...prev.checkedItems };
        const scopedKey = `${activeDayKey}::${itemId}`;

        if (currentlyChecked) {
          delete nextChecked[scopedKey];
          delete nextChecked[itemId];
        } else {
          nextChecked[scopedKey] = true;
        }
        return { ...prev, checkedItems: nextChecked };
      });
    },
    [persistWeeklyState, activeDayKey]
  );

  const handleSelectCardioOption = useCallback(
    (dayId: string, optionId: string) => {
      persistWeeklyState(prev => ({
        ...prev,
        selectedCardioOption: {
          ...prev.selectedCardioOption,
          [dayId]: optionId,
        },
      }));
    },
    [persistWeeklyState]
  );

  const handleWeightChange = useCallback(
    (id: string, value: string) => {
      setWeightsMap(prev => {
        const updated = { ...prev, [id]: value };
        if (userPrefix && currentProgram) {
          try {
            const progWeightKey = `${userPrefix}${currentProgram.id}_${id}_w`;
            if (value.trim()) {
              localStorage.setItem(progWeightKey, value.trim());
            } else {
              localStorage.removeItem(progWeightKey);
            }
          } catch {
            // ignore
          }
        }
        return updated;
      });
    },
    [userPrefix, currentProgram]
  );

  // Manual Exercise Editing Handlers (updates active session template or extra session)
  const mutateSessionExercises = useCallback(
    (mutator: (exercises: Exercise[]) => Exercise[]) => {
      if (!userPrefix || currentSourceDayId === 'off') return;

      setPrograms(prevPrograms => {
        const updatedPrograms = prevPrograms.map(prog => {
          if (prog.id !== currentProgram.id) return prog;

          const extraTarget = (prog.extraSessions || []).find(d => d.id === currentSourceDayId);
          if (extraTarget) {
            const updatedExercises = mutator([...extraTarget.exercises]);
            return {
              ...prog,
              extraSessions: (prog.extraSessions || []).map(d =>
                d.id === currentSourceDayId ? { ...d, exercises: updatedExercises } : d
              ),
            };
          }

          const targetDay = prog.days.find(d => d.id === currentSourceDayId);
          if (!targetDay) return prog;

          const targetSubtitleKey = targetDay.subtitle.trim().toLowerCase();
          const updatedExercises = mutator([...targetDay.exercises]);

          const nextDays = prog.days.map(d => {
            if (
              d.id === currentSourceDayId ||
              (!d.isRestDay && d.subtitle.trim().toLowerCase() === targetSubtitleKey)
            ) {
              return { ...d, exercises: updatedExercises };
            }
            return d;
          });

          return { ...prog, days: nextDays };
        });

        saveUserPrograms(userPrefix, updatedPrograms);
        return updatedPrograms;
      });
    },
    [userPrefix, currentSourceDayId, currentProgram.id]
  );

  const handleUpdateExercise = useCallback(
    (index: number, patch: Partial<Exercise>) => {
      mutateSessionExercises(exercises =>
        exercises.map((ex, idx) => (idx === index ? { ...ex, ...patch } : ex))
      );
    },
    [mutateSessionExercises]
  );

  const handleMoveExercise = useCallback(
    (index: number, direction: -1 | 1) => {
      mutateSessionExercises(exercises => {
        const targetIdx = index + direction;
        if (targetIdx < 0 || targetIdx >= exercises.length) return exercises;
        const copy = [...exercises];
        const [moved] = copy.splice(index, 1);
        copy.splice(targetIdx, 0, moved);
        return copy;
      });
      sounds.playCheck();
    },
    [mutateSessionExercises]
  );

  const handleDeleteExercise = useCallback(
    (index: number) => {
      mutateSessionExercises(exercises => exercises.filter((_, idx) => idx !== index));
      sounds.playCheck();
    },
    [mutateSessionExercises]
  );

  const handleAddExercise = useCallback(() => {
    mutateSessionExercises(exercises => [
      ...exercises,
      {
        id: `${currentSourceDayId}_ex_${Date.now()}`,
        name: 'Novo Exercício',
        targetSetsReps: '3 × 10–12',
        restSeconds: 60,
        notes: '',
        hasWeightInput: true,
        isOptional: false,
      },
    ]);
    sounds.playCheck();
  }, [mutateSessionExercises, currentSourceDayId]);

  const handleRestoreDefaultExercises = useCallback(() => {
    if (!userPrefix || currentProgram.id !== DEFAULT_PROGRAM.id) return;
    if (!window.confirm('Restaurar os exercícios originais da ficha padrão?')) return;
    setPrograms(prev => {
      const updated = prev.map(p => (p.id === DEFAULT_PROGRAM.id ? DEFAULT_PROGRAM : p));
      saveUserPrograms(userPrefix, updated);
      return updated;
    });
    sounds.playCheck();
  }, [userPrefix, currentProgram.id]);

  // Filtered exercises (Versão curta 1h–1h15 hides * optional exercises)
  const displayedExercises = useMemo(() => {
    if (hideOptional && !isEditMode) {
      return currentWorkout.exercises.filter(ex => !ex.isOptional);
    }
    return currentWorkout.exercises;
  }, [currentWorkout.exercises, hideOptional, isEditMode]);

  const hasOptionalExercises = useMemo(
    () => currentWorkout.exercises.some(ex => ex.isOptional),
    [currentWorkout.exercises]
  );

  // Progress metrics per day for NavTabs (persisted weekly)
  const progressByDay = useMemo(() => {
    const result: Record<DayKey, { completed: number; total: number }> = {};

    effectiveDays.forEach(day => {
      if (day.isRestDay) {
        result[day.id] = { completed: 0, total: 0 };
        return;
      }

      const relevantExercises = hideOptional
        ? day.exercises.filter(ex => !ex.isOptional)
        : day.exercises;

      let count = 0;
      let total = relevantExercises.length;

      if (day.cardioOptions && day.cardioOptions.length > 0) {
        total += 1;
        if (isItemChecked(weeklyState, day.id, `cardio_${day.id}`)) count++;
      } else if (day.cardioBlock) {
        total += 1;
        if (isItemChecked(weeklyState, day.id, `cardio_${day.id}`)) count++;
      }

      relevantExercises.forEach(ex => {
        if (isItemChecked(weeklyState, day.id, ex.id)) count++;
      });

      result[day.id] = { completed: count, total };
    });

    return result;
  }, [effectiveDays, weeklyState, hideOptional]);

  // Completed days map for current viewed week
  const completedDaysMap = useMemo(() => {
    const map: Record<DayKey, boolean> = {};
    effectiveDays.forEach(day => {
      map[day.id] = Boolean(weeklyState.completedDays[day.id]);
    });
    return map;
  }, [effectiveDays, weeklyState.completedDays]);

  // Discipline & Streak Analytics
  const disciplineStats = useMemo(() => {
    return calculateDisciplineStats(
      userPrefix,
      currentProgram,
      viewedWeekStart,
      weeklyState,
      historyList
    );
  }, [userPrefix, currentProgram, viewedWeekStart, weeklyState, historyList]);

  // Toggle workout done state for current day (persisted for the entire week!)
  const handleToggleWorkoutDone = useCallback(() => {
    if (!userPrefix || !currentProgram) return;

    const isCurrentlyDone = Boolean(weeklyState.completedDays[activeDayKey]);
    const dayIndex = currentProgram.days.findIndex(d => d.id === activeDayKey);
    const dayOffset = getDayIndexInWeek(currentWorkout, dayIndex >= 0 ? dayIndex : 0);
    const currentMonday = getMondayOfWeek(new Date());
    const dateForEntry =
      viewedWeekStart === currentMonday
        ? formatLocalDate(new Date())
        : getDateForDayIndex(viewedWeekStart, dayOffset);

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dayProgress = progressByDay[activeDayKey] || { completed: 0, total: 0 };

    if (!isCurrentlyDone) {
      const record = {
        date: dateForEntry,
        completedAt: timeStr,
        mode: (hideOptional ? 'short' : 'full') as 'short' | 'full',
        completedCount: dayProgress.completed,
        totalCount: dayProgress.total,
        isRestDay: Boolean(currentWorkout.isRestDay),
        assignedSessionId: currentSourceDayId,
        assignedSessionLabel: currentWorkout.subtitle,
      };

      persistWeeklyState(prev => ({
        ...prev,
        completedDays: {
          ...prev.completedDays,
          [activeDayKey]: record,
        },
      }));

      if (!currentWorkout.isRestDay) {
        snapshotPreviousWeightsForDay(userPrefix, currentProgram.id, currentWorkout, weightsMap);
        setPrevWeightsMap(loadPreviousWeightsForProgram(userPrefix, currentProgram));

        const historyId = `${currentProgram.id}_${viewedWeekStart}_${activeDayKey}`;
        const newEntry: HistoryItem = {
          id: historyId,
          date: dateForEntry,
          weekStart: viewedWeekStart,
          programId: currentProgram.id,
          programTitle: currentProgram.title,
          dayId: activeDayKey,
          dayKey: `${currentWorkout.label} • ${currentWorkout.subtitle}${currentWorkout.isExtra ? ' (Extra)' : ''}`,
          completedAt: timeStr,
          mode: hideOptional ? 'short' : 'full',
          exerciseCount: dayProgress.total,
          completedCount: dayProgress.completed,
        };

        setHistoryList(prev => {
          const filtered = prev.filter(item => item.id !== historyId);
          const updated = [...filtered, newEntry];
          try {
            localStorage.setItem(`${userPrefix}history`, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
      }

      sounds.playTimerDone();
    } else {
      persistWeeklyState(prev => {
        const nextCompleted = { ...prev.completedDays };
        delete nextCompleted[activeDayKey];
        return {
          ...prev,
          completedDays: nextCompleted,
        };
      });

      const historyId = `${currentProgram.id}_${viewedWeekStart}_${activeDayKey}`;
      setHistoryList(prev => {
        const updated = prev.filter(item => item.id !== historyId);
        try {
          localStorage.setItem(`${userPrefix}history`, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });

      sounds.playCheck();
    }
  }, [
    userPrefix,
    currentProgram,
    weeklyState.completedDays,
    activeDayKey,
    currentWorkout,
    currentSourceDayId,
    viewedWeekStart,
    progressByDay,
    hideOptional,
    persistWeeklyState,
    weightsMap,
  ]);

  // Reset checks for current day or entire viewed week
  const handleResetCurrentChecks = useCallback(() => {
    persistWeeklyState(prev => ({
      ...prev,
      checkedItems: clearDayCheckedItems(prev.checkedItems, currentWorkout),
    }));
    setIsResetConfirmOpen(false);
    sounds.playCheck();
  }, [persistWeeklyState, currentWorkout]);

  const handleResetAllChecks = useCallback(() => {
    persistWeeklyState(prev => ({
      ...prev,
      checkedItems: {},
      completedDays: {},
    }));
    setIsResetConfirmOpen(false);
    sounds.playCheck();
  }, [persistWeeklyState]);

  const handleClearHistory = useCallback(() => {
    if (!userPrefix) return;
    setHistoryList([]);
    try {
      localStorage.removeItem(`${userPrefix}history`);
    } catch {
      // ignore
    }
  }, [userPrefix]);

  const handleLogout = useCallback(() => {
    setActiveSession(null);
    setCurrentUser(null);
    setWeeklyState(getEmptyWeeklyState(getMondayOfWeek(new Date())));
    setWeightsMap({});
    setPrevWeightsMap({});
    setHistoryList([]);
  }, []);

  if (!currentUser) {
    return <AuthScreen onSuccess={setCurrentUser} />;
  }

  const todayWeekdayId = getTodayWeekdayId();
  const isCurrentWeek = viewedWeekStart === getMondayOfWeek(new Date());
  const currentDayDone = Boolean(completedDaysMap[activeDayKey]);
  const currentProgress = progressByDay[activeDayKey] || {
    completed: 0,
    total: displayedExercises.length,
  };
  const allDayItemsChecked =
    !currentWorkout.isRestDay &&
    currentProgress.total > 0 &&
    currentProgress.completed >= currentProgress.total;

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col justify-between transition-colors duration-150">
      <div className="w-full max-w-md mx-auto pt-5 pb-28 px-3 sm:px-4">
        {/* Header */}
        <Header
          currentUser={currentUser}
          activeProgramTitle={currentProgram.title}
          onOpenProgramManager={() => setIsProgramManagerOpen(true)}
          onOpenImport={() => setIsImportModalOpen(true)}
          onLogout={handleLogout}
          onResetChecks={() => setIsResetConfirmOpen(true)}
          isDark={isDark}
          onToggleTheme={() => setIsDark(prev => !prev)}
        />

        {/* Weekly Discipline & Streak Dashboard */}
        <StreakDashboard
          stats={disciplineStats}
          viewedWeekStart={viewedWeekStart}
          onShiftWeek={delta => setViewedWeekStart(prev => shiftWeekStart(prev, delta))}
          onJumpToCurrentWeek={() => setViewedWeekStart(getMondayOfWeek(new Date()))}
        />

        {/* 7-Day Weekly Tabs reflecting flexible assignments */}
        <NavTabs
          days={effectiveDays}
          activeDay={activeDayKey}
          todayDayId={isCurrentWeek ? todayWeekdayId : undefined}
          onSelectDay={handleSelectDay}
          completedDays={completedDaysMap}
          progressByDay={progressByDay}
          customizedDays={customizedDaysMap}
        />

        {/* Flexible Day Session Selector, Extra Builder & Off Toggle */}
        <DaySessionSelector
          weekdayLabel={currentWorkout.label}
          currentSessionId={currentSourceDayId}
          currentSubtitle={currentWorkout.subtitle}
          isRestDay={Boolean(currentWorkout.isRestDay)}
          isExtra={Boolean(currentWorkout.isExtra)}
          isCustomized={currentResolved.isCustomized}
          sessionSummaries={sessionSummaries}
          onAssignSession={handleAssignDaySession}
          onResetDayDefault={handleResetDayDefault}
          onCreateExtraSession={handleCreateExtraSession}
          onDeleteExtraSession={handleDeleteExtraSession}
        />

        {/* Day Header, 1h15 Short Mode, Manual Edit Toggle & Guidelines */}
        <div className="flex items-center justify-between gap-2 mb-3 px-1">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-black tracking-tight text-stone-900 dark:text-stone-100 uppercase">
                {currentWorkout.subtitle}
              </h2>
              {currentWorkout.isExtra && (
                <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400">
                  Extra
                </span>
              )}
              {currentWorkout.durationLabel && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                  <Clock className="w-2.5 h-2.5 text-stone-500" />
                  <span>{currentWorkout.durationLabel}</span>
                </span>
              )}
              {!currentWorkout.durationLabel && currentWorkout.scheduleTime && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                  <Clock className="w-2.5 h-2.5 text-stone-500" />
                  <span>{currentWorkout.scheduleTime}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
              {currentWorkout.focus}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!currentWorkout.isRestDay && (
              <button
                type="button"
                onClick={() => setIsEditMode(prev => !prev)}
                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold tracking-tight transition cursor-pointer flex items-center gap-1 ${
                  isEditMode
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
                title="Alterar, adicionar, remover ou reordenar exercícios à mão"
              >
                {isEditMode ? (
                  <>
                    <Check className="w-3 h-3 stroke-[2.8]" />
                    <span>Salvar</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3 h-3" />
                    <span>Editar</span>
                  </>
                )}
              </button>
            )}

            {hasOptionalExercises && !isEditMode && (
              <button
                type="button"
                onClick={() => setHideOptional(prev => !prev)}
                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold tracking-tight transition cursor-pointer flex items-center gap-1 ${
                  hideOptional
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
                title="Versão curta (1h–1h15): oculta os itens opcionais marcados com *"
              >
                <Filter className="w-3 h-3" />
                <span>{hideOptional ? '1h15' : '1h30'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuidelines(prev => !prev)}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                showGuidelines
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 bg-stone-100 dark:bg-stone-800'
              }`}
              title="Ver guia de execução, ombro/lombar e base"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Full Protocol / Guidelines Drawer */}
        {showGuidelines && (
          <div className="mb-3 p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400 space-y-3 shadow-xs animate-fadeIn">
            {currentProgram.protocol ? (
              <>
                <div>
                  <div className="font-bold uppercase text-[10px] text-stone-800 dark:text-stone-200 tracking-wider mb-1">
                    Como Executar
                  </div>
                  <ul className="text-[11px] leading-relaxed space-y-1">
                    {currentProgram.protocol.execution.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="font-bold uppercase text-[10px] text-amber-700 dark:text-amber-400 tracking-wider mb-1 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    <span>Ombro e Lombar</span>
                  </div>
                  <ul className="text-[11px] leading-relaxed space-y-1">
                    {currentProgram.protocol.safety.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                </div>

                {currentProgram.protocol.base && (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="font-bold uppercase text-[10px] text-emerald-700 dark:text-emerald-400 tracking-wider mb-1 flex items-center gap-1">
                      <Utensils className="w-3 h-3" />
                      <span>Base (Nutrição & Sono)</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {currentProgram.protocol.base.map((item, i) => (
                        <span
                          key={i}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div>
                <div className="font-bold uppercase text-[10px] text-stone-700 dark:text-stone-300 tracking-wider mb-1">
                  Diretrizes da Ficha
                </div>
                <div className="text-[11px] leading-relaxed space-y-0.5">
                  {(currentProgram.guidelines || [
                    'Mantenha 1–2 repetições de reserva com técnica sólida.',
                    'Progressão: ao bater o topo das reps em todas as séries, +2–5% de carga.',
                  ]).map((g, i) => (
                    <p key={i}>• {g}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Workout Panel */}
        <main className="space-y-2.5">
          {currentWorkout.isRestDay ? (
            <RestDayCard
              dayLabel={currentWorkout.fullDayName || currentWorkout.label}
              baseGuidelines={currentProgram.protocol?.base}
            />
          ) : isEditMode ? (
            /* Manual Exercise Editor Mode */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-[11px] text-emerald-800 dark:text-emerald-300">
                <span className="font-semibold">
                  Editando: <strong>{currentWorkout.subtitle}</strong>
                </span>
                {currentProgram.id === DEFAULT_PROGRAM.id && (
                  <button
                    type="button"
                    onClick={handleRestoreDefaultExercises}
                    className="text-[10px] font-bold underline hover:opacity-80 cursor-pointer shrink-0"
                  >
                    Restaurar padrão
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {currentWorkout.exercises.map((ex, idx) => (
                  <ExerciseEditorCard
                    key={ex.id}
                    exercise={ex}
                    index={idx}
                    totalCount={currentWorkout.exercises.length}
                    onUpdate={handleUpdateExercise}
                    onMove={handleMoveExercise}
                    onDelete={handleDeleteExercise}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddExercise}
                className="w-full py-2.5 rounded-xl border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-emerald-500 text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Exercício</span>
              </button>
            </div>
          ) : (
            <>
              {/* Pre-training Warmup & Shoulder External Rotation Card */}
              {currentWorkout.warmupCard && (
                <div
                  className={`rounded-xl p-3 border transition-all duration-150 select-none ${
                    isItemChecked(weeklyState, activeDayKey, `warmup_${currentWorkout.id}`)
                      ? 'opacity-45 bg-stone-100 dark:bg-stone-900/40 border-stone-200/60 dark:border-stone-800'
                      : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/70 dark:border-amber-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isItemChecked(
                          weeklyState,
                          activeDayKey,
                          `warmup_${currentWorkout.id}`
                        )}
                        onClick={() => {
                          handleToggleCheck(`warmup_${currentWorkout.id}`);
                          sounds.playCheck();
                        }}
                        className={`w-[1.35rem] h-[1.35rem] rounded-[6px] border flex items-center justify-center transition-colors shrink-0 mt-0.5 cursor-pointer ${
                          isItemChecked(weeklyState, activeDayKey, `warmup_${currentWorkout.id}`)
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white dark:bg-stone-800 border-amber-300 dark:border-amber-700 hover:border-amber-500'
                        }`}
                      >
                        {isItemChecked(weeklyState, activeDayKey, `warmup_${currentWorkout.id}`) && (
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Flame className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                            {currentWorkout.warmupCard.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-700 dark:text-stone-300 mt-0.5 leading-snug">
                          {currentWorkout.warmupCard.description}
                        </p>
                      </div>
                    </div>

                    {currentWorkout.warmupCard.restSeconds > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          timerService.start(
                            currentWorkout.warmupCard!.restSeconds,
                            currentWorkout.warmupCard!.title
                          )
                        }
                        className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-white dark:bg-stone-800 px-2 py-1 rounded-lg border border-amber-200/80 dark:border-amber-800/60 cursor-pointer active:scale-95 transition"
                      >
                        <Timer className="w-2.5 h-2.5" />
                        <span>{currentWorkout.warmupCard.restSeconds}s</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Selectable Running Session (Corrida + Core) */}
              {currentWorkout.cardioOptions && currentWorkout.cardioOptions.length > 0 && (
                <CardioOptionsCard
                  dayId={currentWorkout.id}
                  options={currentWorkout.cardioOptions}
                  selectedOptionId={weeklyState.selectedCardioOption[currentWorkout.id]}
                  isCompleted={isItemChecked(weeklyState, activeDayKey, `cardio_${currentWorkout.id}`)}
                  onSelectOption={handleSelectCardioOption}
                  onToggleCheck={handleToggleCheck}
                />
              )}

              {/* Legacy Cardio Block Top */}
              {!currentWorkout.cardioOptions &&
                currentWorkout.cardioBlock &&
                currentWorkout.cardioBlock.position === 'before' && (
                  <CardioBlockCard
                    id={`cardio_${currentWorkout.id}`}
                    text={currentWorkout.cardioBlock.text}
                    tag={currentWorkout.cardioBlock.tag}
                    isCompleted={isItemChecked(weeklyState, activeDayKey, `cardio_${currentWorkout.id}`)}
                    onToggleCheck={handleToggleCheck}
                  />
                )}

              {/* Exercise Cards */}
              <div className="space-y-2">
                {displayedExercises.map(ex => (
                  <ExerciseCard
                    key={ex.id}
                    exercise={ex}
                    isCompleted={isItemChecked(weeklyState, activeDayKey, ex.id)}
                    weight={weightsMap[ex.id] || ''}
                    previousWeight={prevWeightsMap[ex.id]}
                    onToggleCheck={handleToggleCheck}
                    onWeightChange={handleWeightChange}
                  />
                ))}
              </div>

              {/* Legacy Cardio Block Bottom */}
              {!currentWorkout.cardioOptions &&
                currentWorkout.cardioBlock &&
                currentWorkout.cardioBlock.position === 'after' && (
                  <CardioBlockCard
                    id={`cardio_${currentWorkout.id}`}
                    text={currentWorkout.cardioBlock.text}
                    tag={currentWorkout.cardioBlock.tag}
                    isCompleted={isItemChecked(weeklyState, activeDayKey, `cardio_${currentWorkout.id}`)}
                    onToggleCheck={handleToggleCheck}
                  />
                )}
            </>
          )}

          {/* Workout / Off Completion Button (Persisted Weekly) */}
          {!isEditMode && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleToggleWorkoutDone}
                className={`w-full py-3.5 rounded-xl font-bold text-xs tracking-wider uppercase shadow-xs transition duration-150 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                  currentDayDone
                    ? 'bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900'
                    : currentWorkout.isRestDay
                    ? 'bg-stone-200 hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100'
                    : allDayItemsChecked
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-white ring-2 ring-emerald-300/70 shadow-md'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-700/20'
                }`}
              >
                {currentDayDone ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                    <span>
                      {currentWorkout.isRestDay
                        ? 'Dia Off Registrado (Desfazer)'
                        : 'Concluído na Semana (Desfazer)'}
                    </span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>
                      {currentWorkout.isRestDay
                        ? 'Marcar Descanso Respeitado'
                        : `Treino Concluído${
                            currentProgress.completed > 0
                              ? ` (${currentProgress.completed}/${currentProgress.total})`
                              : ''
                          }`}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Workout History Log */}
          <WorkoutHistorySection historyList={historyList} onClearHistory={handleClearHistory} />
        </main>
      </div>

      {/* Floating Rest Timer */}
      <RestTimerFloat />

      {/* Programs Manager Modal */}
      <ProgramsManagerModal
        isOpen={isProgramManagerOpen}
        onClose={() => setIsProgramManagerOpen(false)}
        programs={programs}
        activeProgramId={activeProgramId}
        onSelectProgram={handleSelectProgram}
        onOpenImport={() => setIsImportModalOpen(true)}
        onDeleteProgram={handleDeleteProgram}
        onAddPreset={handleAddPreset}
      />

      {/* Import Workout PDF / Text / Manual Modal */}
      <ImportWorkoutModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSaveProgram={handleSaveNewProgram}
      />

      {/* Reset Confirmation Dialog */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 w-full max-w-xs shadow-xl space-y-3">
            <div className="flex items-center gap-2 text-stone-900 dark:text-stone-100 font-semibold text-xs">
              <RotateCcw className="w-4 h-4 text-stone-500" />
              <span>Zerar Checkboxes da Semana</span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Suas cargas (kg) e seu histórico continuam salvos. Escolha o que deseja desmarcar nesta semana:
            </p>
            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={handleResetCurrentChecks}
                className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-left transition cursor-pointer"
              >
                Desmarcar apenas {currentWorkout.label} ({currentWorkout.subtitle})
              </button>
              <button
                type="button"
                onClick={handleResetAllChecks}
                className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-left transition cursor-pointer"
              >
                Desmarcar toda a semana atual
              </button>
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="w-full py-2 px-3 rounded-lg text-xs font-medium text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 transition text-center cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
