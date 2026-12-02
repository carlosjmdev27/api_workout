import type { ExerciseProgressDetail, TrainedExercise } from '@gym/shared';
import { request } from './http-client';

/** Global progression per catalog exercise (every routine and day together). */
export const progressApi = {
  trainedExercises: (): Promise<TrainedExercise[]> => request('GET', '/progress/exercises'),
  exercise: (catalogExerciseId: string): Promise<ExerciseProgressDetail> =>
    request('GET', `/progress/exercises/${encodeURIComponent(catalogExerciseId)}`),
};
