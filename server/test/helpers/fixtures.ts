import type { CatalogExercise, DayExercise, RoutineDetail, SetType, WorkoutDay } from '@gym/shared';
import type { TestApp } from './test-app.js';

/** Unwraps `data` or fails the test with the API error. */
async function data<T>(promise: ReturnType<TestApp['call']>): Promise<T> {
  const result = await promise;
  if (result.status >= 300 || result.json?.data === undefined) throw new Error(`${result.status}: ${result.text}`);
  return result.json.data as T;
}

export const createRoutine = (app: TestApp, token: string, name: string): Promise<RoutineDetail> =>
  data(app.call('POST', '/routines', { token, body: { name, description: 'Descripción' } }));

export const createDay = (app: TestApp, token: string, routineId: string, name: string): Promise<WorkoutDay> =>
  data(app.call('POST', `/routines/${routineId}/days`, { token, body: { name } }));

/** Base catalog exercise of a muscle group (seeded catalog). */
export async function catalogExercise(app: TestApp, token: string, muscleGroup: string): Promise<CatalogExercise> {
  const list = await data<CatalogExercise[]>(app.call('GET', '/exercises/catalog', { token }));
  const found = list.find((exercise) => exercise.muscleGroup === muscleGroup && !exercise.isCustom);
  if (!found) throw new Error(`No catalog exercise for ${muscleGroup}`);
  return found;
}

export interface PlannedSetSpec {
  setType: SetType;
  targetRepMin: number;
  targetRepMax: number;
  targetWeight?: number;
}

export const addExercise = (
  app: TestApp,
  token: string,
  dayId: string,
  exercise: { name: string; catalogExerciseId?: string; notes?: string; sets: PlannedSetSpec[] },
): Promise<DayExercise> => data(app.call('POST', `/days/${dayId}/exercises`, { token, body: exercise }));

export interface DoneSet {
  exercise: DayExercise;
  weight: number | null;
  reps: number;
  setType?: SetType;
}

/** Saves a finished workout of `dayId` that ended `daysAgo` days ago (sets numbered per exercise). */
export async function logSession(app: TestApp, token: string, dayId: string, daysAgo: number, sets: DoneSet[]): Promise<string> {
  const end = new Date(Date.now() - daysAgo * 86_400_000);
  const counters = new Map<string, number>();
  const body = {
    workoutDayId: dayId,
    startedAt: new Date(end.getTime() - 3_600_000).toISOString(),
    completedAt: end.toISOString(),
    sets: sets.map((set) => {
      const setNumber = (counters.get(set.exercise.id) ?? 0) + 1;
      counters.set(set.exercise.id, setNumber);
      return { dayExerciseId: set.exercise.id, setNumber, setType: set.setType ?? 'normal', actualWeight: set.weight, actualReps: set.reps };
    }),
  };
  const session = await data<{ id: string }>(app.call('POST', '/sessions', { token, body }));
  return session.id;
}
