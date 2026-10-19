import { WorkoutProgram, WorkoutDay, Exercise } from '../types/workout';
import { DEFAULT_PROGRAM, PRESET_PROGRAMS } from '../data/workouts';

export function getUserPrograms(userPrefix: string): WorkoutProgram[] {
  try {
    const raw = localStorage.getItem(`${userPrefix}programs`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading user programs', err);
  }
  // Default to standard program
  return [DEFAULT_PROGRAM];
}

export function saveUserPrograms(userPrefix: string, programs: WorkoutProgram[]): void {
  try {
    localStorage.setItem(`${userPrefix}programs`, JSON.stringify(programs));
  } catch (err) {
    console.error('Error saving user programs', err);
  }
}

export function getActiveProgramId(userPrefix: string, programs: WorkoutProgram[]): string {
  try {
    const saved = localStorage.getItem(`${userPrefix}active_program_id`);
    if (saved && programs.some(p => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return programs[0]?.id || DEFAULT_PROGRAM.id;
}

export function setActiveProgramId(userPrefix: string, programId: string): void {
  try {
    localStorage.setItem(`${userPrefix}active_program_id`, programId);
  } catch (err) {
    console.error('Error setting active program id', err);
  }
}

// Convert any user-uploaded file (PDF or image) to base64
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // remove data:*/*;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

// Client-side heuristic parser as instant fallback if AI endpoint is not reachable
export function parseTextHeuristically(rawText: string, fallbackTitle?: string): WorkoutProgram {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const title = fallbackTitle || lines[0] || 'Nova Ficha de Treino';

  const days: WorkoutDay[] = [];
  let currentDay: WorkoutDay = {
    id: 'dia_1',
    label: 'Treino A',
    subtitle: 'Principal',
    focus: 'Geral',
    exercises: [],
  };

  const dayRegex = /^(treino\s+[a-z0-9]|dia\s+[0-9]+|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)/i;
  const setsRepsRegex = /(\d+\s*[xX]\s*\d+(?:[–\-]\d+)?(?:\s*reps?)?)/i;

  let exerciseCount = 1;
  let dayCount = 1;

  for (const line of lines) {
    if (dayRegex.test(line) || line.toLowerCase().startsWith('ficha ')) {
      if (currentDay.exercises.length > 0) {
        days.push(currentDay);
        dayCount++;
        currentDay = {
          id: `dia_${dayCount}`,
          label: line.split(/[-:]/)[0]?.trim() || `Treino ${String.fromCharCode(64 + dayCount)}`,
          subtitle: line.split(/[-:]/)[1]?.trim() || 'Grupamento',
          focus: 'Hipertrofia',
          exercises: [],
        };
      } else {
        currentDay.label = line.split(/[-:]/)[0]?.trim() || currentDay.label;
        currentDay.subtitle = line.split(/[-:]/)[1]?.trim() || currentDay.subtitle;
      }
      continue;
    }

    // Try to identify exercise
    if (line.length > 3) {
      const match = line.match(setsRepsRegex);
      const setsReps = match ? match[1] : '3x 10–12 reps';
      const cleanName = line.replace(setsRepsRegex, '').replace(/^[-*•\d.)]+\s*/, '').trim();

      if (cleanName.length > 2) {
        const ex: Exercise = {
          id: `ex_${Date.now()}_${exerciseCount++}`,
          name: `${currentDay.exercises.length + 1}. ${cleanName}`,
          targetSetsReps: setsReps,
          restSeconds: 60,
          notes: 'Cadência controlada',
          hasWeightInput: !cleanName.toLowerCase().includes('cardio') && !cleanName.toLowerCase().includes('alongamento'),
        };
        currentDay.exercises.push(ex);
      }
    }
  }

  if (currentDay.exercises.length > 0) {
    days.push(currentDay);
  }

  if (days.length === 0) {
    // Default fallback day if nothing matched
    days.push({
      id: 'dia_1',
      label: 'Treino A',
      subtitle: 'Geral',
      focus: 'Hipertrofia',
      exercises: [
        {
          id: `ex_${Date.now()}_1`,
          name: '1. Exercício Principal',
          targetSetsReps: '3x 10–12 reps',
          restSeconds: 60,
          notes: 'Execução com técnica controlada',
          hasWeightInput: true,
        },
      ],
    });
  }

  return {
    id: `prog_${Date.now()}`,
    title: title.length > 40 ? title.substring(0, 40) : title,
    description: `Ficha importada com ${days.length} divisões`,
    createdAt: new Date().toISOString(),
    days,
  };
}
