export type DayKey = string;

export interface Exercise {
  id: string;
  name: string;
  targetSetsReps: string;
  restSeconds: number; // e.g. 120, 90, 75, 60, 45, 30
  notes: string;
  hasWeightInput: boolean;
  warmup?: boolean;
  isOptional?: boolean; // Cinza no PDF: opcional (corte para treinar em 1h)
  isCardio?: boolean;
}

export interface WorkoutDay {
  id: DayKey;
  label: string; // "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"
  fullDayName?: string; // "Segunda", "Terça", etc.
  subtitle: string; // "Corrida + Superior A", "Inferior A", etc.
  focus: string; // e.g. "Peitoral, Dorsal & Ombros", "Quadríceps & Glúteos"
  scheduleTime?: string; // "16h", "5h30", "opcional"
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

export interface WorkoutProgram {
  id: string;
  title: string;
  description?: string;
  isDefault?: boolean;
  createdAt: string;
  guidelines?: string[];
  days: WorkoutDay[];
}

export interface ExerciseLog {
  completed: boolean;
  weight: string;
  lastUpdated?: string;
  notes?: string;
}

export interface WorkoutHistoryEntry {
  date: string; // YYYY-MM-DD
  programId?: string;
  dayKey: DayKey;
  completedAt: string;
  exerciseCount: number;
  completedCount: number;
}
