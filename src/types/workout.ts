export type DayKey = string;

export interface Exercise {
  id: string;
  name: string;
  targetSetsReps: string;
  restSeconds: number; // e.g. 150, 120, 75, 60, 45
  notes: string;
  hasWeightInput: boolean;
  warmup?: boolean;
  isOptional?: boolean; // Itens com * (Versão curta 1h–1h15: pular itens com *)
  isCardio?: boolean;
}

export interface CardioOption {
  id: string;
  label: string;
  volume: string;
  notes?: string;
  timerSeconds?: number;
}

export interface WorkoutDay {
  id: DayKey;
  label: string; // "SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"
  fullDayName?: string; // "Segunda-feira", etc.
  subtitle: string; // "Fullbody A", "Corrida + Core", "Off", etc.
  focus: string;
  scheduleTime?: string;
  durationLabel?: string; // e.g. "1h30 | 1h15 sem *"
  isRestDay?: boolean;
  isExtra?: boolean; // Treino extra opcional adicionado à mão
  cardioOptions?: CardioOption[];
  cardioBlock?: {
    text: string;
    position: 'before' | 'after';
    tag?: string;
  };
  warmupCard?: {
    title: string;
    restSeconds: number;
    description: string;
  };
  exercises: Exercise[];
}

export interface ProgramProtocol {
  execution: string[];
  safety: string[];
  base?: string[];
}

export interface WorkoutProgram {
  id: string;
  title: string;
  description?: string;
  isDefault?: boolean;
  createdAt: string;
  weeklyTarget?: number; // e.g. 4 treinos na semana (3 day off)
  guidelines?: string[];
  protocol?: ProgramProtocol;
  days: WorkoutDay[];
  extraSessions?: WorkoutDay[]; // Treinos extras criados à mão disponíveis no seletor
}

export interface ExerciseLog {
  completed: boolean;
  weight: string;
  lastUpdated?: string;
  notes?: string;
}

export interface DayCompletionRecord {
  date: string; // YYYY-MM-DD
  completedAt: string; // HH:mm
  mode: 'full' | 'short';
  completedCount: number;
  totalCount: number;
  isRestDay?: boolean;
  assignedSessionId?: string;
  assignedSessionLabel?: string;
}

export interface WeeklyTrackingState {
  weekStart: string; // Monday YYYY-MM-DD
  checkedItems: Record<string, boolean>;
  selectedCardioOption: Record<string, string>; // dayId -> optionId
  completedDays: Record<string, DayCompletionRecord>; // dayId -> record
  dayAssignments?: Record<string, string>; // weekdayId -> sourceDayId | 'off'
}

export interface WorkoutHistoryEntry {
  id?: string;
  date: string; // YYYY-MM-DD
  weekStart?: string; // Monday YYYY-MM-DD
  programId?: string;
  programTitle?: string;
  dayId?: string;
  dayKey: DayKey;
  completedAt: string;
  mode?: 'full' | 'short';
  exerciseCount?: number;
  completedCount?: number;
}
