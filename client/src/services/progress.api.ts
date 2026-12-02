import type { ExerciseProgressDetail, TrainedExercise, WeeklyVolume } from '@gym/shared';
import type { LocalWeekBounds } from '../utils/dates';
import { request } from './http-client';

/** Global progression per catalog exercise (every routine and day together). */
export const progressApi = {
  trainedExercises: (): Promise<TrainedExercise[]> => request('GET', '/progress/exercises'),
  exercise: (catalogExerciseId: string): Promise<ExerciseProgressDetail> =>
    request('GET', `/progress/exercises/${encodeURIComponent(catalogExerciseId)}`),
  /** Local Mondays 00:00 (previous, current, next) as ISO instants. */
  weeklyVolume: (bounds: LocalWeekBounds): Promise<WeeklyVolume> =>
    request('GET', `/progress/weekly-volume?${new URLSearchParams({ ...bounds }).toString()}`),
};
