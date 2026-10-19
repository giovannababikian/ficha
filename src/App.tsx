import { useState, useEffect, useMemo, useCallback } from 'react';
import { WorkoutDay, WorkoutProgram, DayKey } from './types/workout';
import { DEFAULT_PROGRAM } from './data/workouts';
import { UserSession } from './types/auth';
import { getActiveSession, setActiveSession, getUserStoragePrefix } from './utils/authStorage';
import {
  getUserPrograms,
  saveUserPrograms,
  getActiveProgramId,
  setActiveProgramId,
} from './utils/workoutStorage';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { NavTabs } from './components/NavTabs';
import { ExerciseCard } from './components/ExerciseCard';
import { CardioBlockCard } from './components/CardioBlockCard';
import { RestTimerFloat } from './components/RestTimerFloat';
import { WorkoutHistorySection, HistoryItem } from './components/WorkoutHistorySection';
import { ProgramsManagerModal } from './components/ProgramsManagerModal';
import { ImportWorkoutModal } from './components/ImportWorkoutModal';
import { sounds } from './utils/audio';
import { Check, CheckCircle2, RotateCcw, Clock, Info, Filter } from 'lucide-react';

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getDayIdForWeekday(dayOfWeek: number, days: WorkoutDay[]): DayKey {
  const map: Record<number, string> = {
    1: 'seg',
    2: 'ter',
    3: 'qua',
    4: 'qui',
    5: 'sex',
    6: 'sab',
    0: 'seg', // Sunday defaults to Monday
  };
  const targetId = map[dayOfWeek] || 'seg';
  return days.some(d => d.id === targetId) ? targetId : (days[0]?.id || 'seg');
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

  const [activeDayKey, setActiveDayKey] = useState<DayKey>('seg');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [weightsMap, setWeightsMap] = useState<Record<string, string>>({});
  const [completedDays, setCompletedDays] = useState<Record<DayKey, boolean>>({});

  // Filter: show all or only essential (under 1 hour)
  const [hideOptional, setHideOptional] = useState<boolean>(false);
  const [showGuidelines, setShowGuidelines] = useState<boolean>(false);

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

  // Load user programs and active program
  useEffect(() => {
    if (!currentUser || !userPrefix) return;

    let userProgs = getUserPrograms(userPrefix);

    // If user's stored default program is from previous version, update with new default PDF program
    const hasOldDefault = userProgs.some(p => p.id === 'ficha_padrao_a_b_core');
    if (hasOldDefault || !userProgs.some(p => p.id === DEFAULT_PROGRAM.id)) {
      userProgs = [DEFAULT_PROGRAM, ...userProgs.filter(p => p.id !== 'ficha_padrao_a_b_core')];
      saveUserPrograms(userPrefix, userProgs);
      setActiveProgramId(userPrefix, DEFAULT_PROGRAM.id);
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
      const dayOfWeek = new Date().getDay();
      setActiveDayKey(getDayIdForWeekday(dayOfWeek, currentProgram.days));
    }
  }, [currentProgram, activeDayKey]);

  // Load checks, weights, and day completion statuses for currentProgram
  useEffect(() => {
    if (!currentUser || !userPrefix || !currentProgram) return;

    const newChecked: Record<string, boolean> = {};
    const newWeights: Record<string, string> = {};
    const todayStr = getTodayStr();

    currentProgram.days.forEach(day => {
      // Check cardio block status
      if (day.cardioBlock) {
        const cardioKey = `${userPrefix}${currentProgram.id}_cardio_${day.id}_c`;
        if (localStorage.getItem(cardioKey) === '1') {
          newChecked[`cardio_${day.id}`] = true;
        }
      }

      day.exercises.forEach(ex => {
        const progCheckKey = `${userPrefix}${currentProgram.id}_${ex.id}_c`;
        const legacyCheckKey = `${userPrefix}${ex.id}_c`;
        const isC = localStorage.getItem(progCheckKey) === '1' || localStorage.getItem(legacyCheckKey) === '1';
        if (isC) newChecked[ex.id] = true;

        const progWeightKey = `${userPrefix}${currentProgram.id}_${ex.id}_w`;
        const legacyWeightKey = `${userPrefix}${ex.id}_w`;
        const w = localStorage.getItem(progWeightKey) || localStorage.getItem(legacyWeightKey);
        if (w) newWeights[ex.id] = w;
      });
    });

    const newCompletedDays: Record<DayKey, boolean> = {};
    currentProgram.days.forEach(day => {
      const doneKey = `${userPrefix}${currentProgram.id}_done_${day.id}_${todayStr}`;
      newCompletedDays[day.id] = localStorage.getItem(doneKey) === '1';
    });

    // Load workout history
    let savedHistory: HistoryItem[] = [];
    try {
      const raw = localStorage.getItem(`${userPrefix}history`);
      if (raw) savedHistory = JSON.parse(raw);
    } catch {
      savedHistory = [];
    }

    setCheckedMap(newChecked);
    setWeightsMap(newWeights);
    setCompletedDays(newCompletedDays);
    setHistoryList(savedHistory);
  }, [currentUser, userPrefix, currentProgram]);

  const handleSelectProgram = useCallback((programId: string) => {
    if (!userPrefix) return;
    setActiveProgramIdState(programId);
    setActiveProgramId(userPrefix, programId);
    sounds.playCheck();
  }, [userPrefix]);

  const handleSaveNewProgram = useCallback((newProgram: WorkoutProgram) => {
    if (!userPrefix) return;
    setPrograms(prev => {
      const updated = [...prev, newProgram];
      saveUserPrograms(userPrefix, updated);
      return updated;
    });

    setActiveProgramIdState(newProgram.id);
    setActiveProgramId(userPrefix, newProgram.id);
    if (newProgram.days.length > 0) {
      setActiveDayKey(newProgram.days[0].id);
    }
    sounds.playTimerDone();
  }, [userPrefix]);

  const handleDeleteProgram = useCallback((programId: string) => {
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
  }, [userPrefix, activeProgramId]);

  const handleAddPreset = useCallback((preset: WorkoutProgram) => {
    if (!userPrefix) return;
    const cloned: WorkoutProgram = {
      ...preset,
      id: `prog_preset_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    handleSaveNewProgram(cloned);
  }, [userPrefix, handleSaveNewProgram]);

  const handleSelectDay = useCallback((day: DayKey) => {
    setActiveDayKey(day);
    if (!userPrefix) return;
    try {
      localStorage.setItem(`${userPrefix}${currentProgram.id}_active_day`, day);
    } catch {
      // ignore
    }
  }, [userPrefix, currentProgram.id]);

  const handleToggleCheck = useCallback((id: string) => {
    setCheckedMap(prev => {
      const nextState = !prev[id];
      const updated = { ...prev, [id]: nextState };
      if (userPrefix && currentProgram) {
        try {
          const progCheckKey = `${userPrefix}${currentProgram.id}_${id}_c`;
          if (nextState) {
            localStorage.setItem(progCheckKey, '1');
          } else {
            localStorage.removeItem(progCheckKey);
          }
        } catch {
          // ignore
        }
      }
      return updated;
    });
  }, [userPrefix, currentProgram]);

  const handleWeightChange = useCallback((id: string, value: string) => {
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
  }, [userPrefix, currentProgram]);

  const currentWorkout: WorkoutDay = useMemo(() => {
    return currentProgram.days.find(d => d.id === activeDayKey) || currentProgram.days[0] || {
      id: 'default',
      label: 'SEG',
      subtitle: 'Treino',
      focus: 'Hipertrofia',
      exercises: [],
    };
  }, [currentProgram, activeDayKey]);

  // Filtered exercises (if user wants to see only 1h mandatory exercises)
  const displayedExercises = useMemo(() => {
    if (hideOptional) {
      return currentWorkout.exercises.filter(ex => !ex.isOptional);
    }
    return currentWorkout.exercises;
  }, [currentWorkout.exercises, hideOptional]);

  // Toggle workout done state for current day
  const handleToggleWorkoutDone = useCallback(() => {
    if (!userPrefix || !currentProgram) return;
    const todayStr = getTodayStr();
    const currentStatus = completedDays[activeDayKey];
    const newStatus = !currentStatus;

    setCompletedDays(prev => ({
      ...prev,
      [activeDayKey]: newStatus,
    }));

    try {
      const doneKey = `${userPrefix}${currentProgram.id}_done_${activeDayKey}_${todayStr}`;
      if (newStatus) {
        localStorage.setItem(doneKey, '1');
        sounds.playTimerDone();

        // Add to history record
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const newEntry: HistoryItem = {
          date: todayStr,
          dayKey: `${currentWorkout.label} • ${currentWorkout.subtitle}`,
          completedAt: timeStr,
        };
        setHistoryList(prev => {
          const updated = [...prev, newEntry];
          localStorage.setItem(`${userPrefix}history`, JSON.stringify(updated));
          return updated;
        });
      } else {
        localStorage.removeItem(doneKey);
        sounds.playCheck();
      }
    } catch {
      // ignore
    }
  }, [userPrefix, currentProgram, completedDays, activeDayKey, currentWorkout.label, currentWorkout.subtitle]);

  // Reset checks
  const handleResetCurrentChecks = useCallback(() => {
    if (!userPrefix || !currentProgram) return;
    const nextChecked = { ...checkedMap };
    currentWorkout.exercises.forEach(ex => {
      delete nextChecked[ex.id];
      try {
        localStorage.removeItem(`${userPrefix}${currentProgram.id}_${ex.id}_c`);
        localStorage.removeItem(`${userPrefix}${ex.id}_c`);
      } catch {
        // ignore
      }
    });
    if (currentWorkout.cardioBlock) {
      delete nextChecked[`cardio_${currentWorkout.id}`];
      try {
        localStorage.removeItem(`${userPrefix}${currentProgram.id}_cardio_${currentWorkout.id}_c`);
      } catch {
        // ignore
      }
    }
    setCheckedMap(nextChecked);
    setIsResetConfirmOpen(false);
    sounds.playCheck();
  }, [userPrefix, currentProgram, checkedMap, currentWorkout]);

  const handleResetAllChecks = useCallback(() => {
    if (!userPrefix || !currentProgram) return;
    currentProgram.days.forEach(day => {
      day.exercises.forEach(ex => {
        try {
          localStorage.removeItem(`${userPrefix}${currentProgram.id}_${ex.id}_c`);
          localStorage.removeItem(`${userPrefix}${ex.id}_c`);
        } catch {
          // ignore
        }
      });
      if (day.cardioBlock) {
        try {
          localStorage.removeItem(`${userPrefix}${currentProgram.id}_cardio_${day.id}_c`);
        } catch {
          // ignore
        }
      }
    });
    setCheckedMap({});
    setIsResetConfirmOpen(false);
    sounds.playCheck();
  }, [userPrefix, currentProgram]);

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
    setCheckedMap({});
    setWeightsMap({});
    setHistoryList([]);
  }, []);

  // Progress metrics
  const progressByDay = useMemo(() => {
    const result: Record<DayKey, { completed: number; total: number }> = {};

    currentProgram.days.forEach(day => {
      let count = 0;
      let total = day.exercises.length;

      if (day.cardioBlock) {
        total += 1;
        if (checkedMap[`cardio_${day.id}`]) count++;
      }

      day.exercises.forEach(ex => {
        if (checkedMap[ex.id]) count++;
      });

      result[day.id] = { completed: count, total };
    });

    return result;
  }, [currentProgram, checkedMap]);

  // If user is not logged in, render clean AuthScreen
  if (!currentUser) {
    return <AuthScreen onSuccess={setCurrentUser} />;
  }

  const currentDayDone = completedDays[activeDayKey];
  const currentProgress = progressByDay[activeDayKey] || { completed: 0, total: currentWorkout.exercises.length };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col justify-between transition-colors duration-150">
      <div className="w-full max-w-md mx-auto pt-5 pb-28 px-3 sm:px-4">
        {/* Header with Athlete Profile & Program Selector */}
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

        {/* Dynamic Navigation Tabs for 6 Days (SEG, TER, QUA, QUI, SEX, SÁB) */}
        <NavTabs
          days={currentProgram.days}
          activeDay={activeDayKey}
          onSelectDay={handleSelectDay}
          completedDays={completedDays}
          progressByDay={progressByDay}
        />

        {/* Day Header & Subtitle */}
        <div className="flex items-center justify-between mb-3 px-1">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black tracking-tight text-stone-900 dark:text-stone-100 uppercase">
                {currentWorkout.subtitle}
              </h2>
              {currentWorkout.scheduleTime && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                  <Clock className="w-2.5 h-2.5 text-stone-500" />
                  <span>{currentWorkout.scheduleTime}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {currentWorkout.focus}
            </p>
          </div>

          {/* Quick Filter: 1h mode */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHideOptional(prev => !prev)}
              className={`p-1.5 rounded-lg text-[10px] font-bold tracking-tight transition cursor-pointer flex items-center gap-1 ${
                hideOptional
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900'
              }`}
              title="Filtrar apenas exercícios essenciais para treinar em 1h"
            >
              <Filter className="w-3 h-3" />
              <span>{hideOptional ? 'Treino 1h' : 'Todos'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuidelines(prev => !prev)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 bg-stone-100 dark:bg-stone-800 transition cursor-pointer"
              title="Ver notas técnicas do plano"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Guidelines / Cues Banner */}
        {showGuidelines && (
          <div className="mb-3 p-3 bg-stone-100/90 dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-400 space-y-1 animate-fadeIn">
            <div className="font-bold uppercase text-[10px] text-stone-700 dark:text-stone-300 tracking-wider">
              Diretrizes Técnicas da Ficha:
            </div>
            <div className="text-[11px] leading-relaxed space-y-0.5">
              <p>• <strong className="text-stone-800 dark:text-stone-200">Cinza = opcional</strong>: Corte os exercícios opcionais caso precise treinar em até 1 hora.</p>
              <p>• <strong className="text-stone-800 dark:text-stone-200">RPE 8</strong>: Interrompa a série com 2 repetições em reserva (técnica sem falha total).</p>
              <p>• <strong className="text-stone-800 dark:text-stone-200">Ombro</strong>: Limite de dor até 3/10; não realizar movimentos overhead (acima da cabeça).</p>
            </div>
          </div>
        )}

        {/* Main Workout Panel */}
        <main className="space-y-2.5">
          {/* Cardio / Interval Block (Top position: SEG, QUA, SÁB) */}
          {currentWorkout.cardioBlock && currentWorkout.cardioBlock.position === 'before' && (
            <CardioBlockCard
              id={`cardio_${currentWorkout.id}`}
              text={currentWorkout.cardioBlock.text}
              tag={currentWorkout.cardioBlock.tag}
              isCompleted={!!checkedMap[`cardio_${currentWorkout.id}`]}
              onToggleCheck={handleToggleCheck}
            />
          )}

          {/* Exercise Cards */}
          <div className="space-y-2">
            {displayedExercises.map(ex => (
              <ExerciseCard
                key={ex.id}
                exercise={ex}
                isCompleted={!!checkedMap[ex.id]}
                weight={weightsMap[ex.id] || ''}
                onToggleCheck={handleToggleCheck}
                onWeightChange={handleWeightChange}
              />
            ))}
          </div>

          {/* Cardio / Running Block (Bottom position: SEX - corrida 3 km) */}
          {currentWorkout.cardioBlock && currentWorkout.cardioBlock.position === 'after' && (
            <CardioBlockCard
              id={`cardio_${currentWorkout.id}`}
              text={currentWorkout.cardioBlock.text}
              tag={currentWorkout.cardioBlock.tag}
              isCompleted={!!checkedMap[`cardio_${currentWorkout.id}`]}
              onToggleCheck={handleToggleCheck}
            />
          )}

          {/* Workout Completion Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleToggleWorkoutDone}
              className={`w-full py-3.5 rounded-xl font-bold text-xs tracking-wider uppercase shadow-xs transition duration-150 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] ${
                currentDayDone
                  ? 'bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-700/20'
              }`}
            >
              {currentDayDone ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                  <span>Concluído Hoje (Desfazer)</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>
                    Treino Concluído
                    {currentProgress.completed > 0 && ` (${currentProgress.completed}/${currentProgress.total})`}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Workout History Log */}
          <WorkoutHistorySection
            historyList={historyList}
            onClearHistory={handleClearHistory}
          />
        </main>
      </div>

      {/* Floating Rest Timer (Subscribed independently to timerService) */}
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
              <span>Zerar Checkboxes</span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Escolha quais caixas de marcação deseja desmarcar para o próximo treino:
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
                Desmarcar todos os dias desta ficha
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
