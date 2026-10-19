export type DayKey = string;

export interface Exercise {
  id: string;
  name: string;
  targetSetsReps: string;
  restSeconds: number; // e.g. 120, 90, 75, 60, 45, 30
  notes: string;
  hasWeightInput: boolean;
  warmup?: boolean;
}

export interface WorkoutDay {
  id: DayKey;
  label: string; // "Terça", "Segunda", "Treino A", "Dia 1", etc.
  subtitle: string; // "Treino A", "Peito/Tríceps", "Inferiores", etc.
  focus: string; // e.g. "Inferiores & Glúteo", "Peitoral e Tríceps"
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
