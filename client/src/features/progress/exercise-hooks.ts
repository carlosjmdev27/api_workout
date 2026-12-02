import { useQuery } from '@tanstack/react-query';
import { progressApi } from '../../services/progress.api';
import type { LocalWeekBounds } from '../../utils/dates';

/** Root "progress": refetched when a workout is saved or a custom exercise changes. */
export const progressKeys = {
  exercises: ['progress', 'exercises'] as const,
  exercise: (catalogExerciseId: string) => ['progress', 'exercises', catalogExerciseId] as const,
  weeklyVolume: (weekStart: string) => ['progress', 'weekly-volume', weekStart] as const,
};

export function useTrainedExercises() {
  return useQuery({ queryKey: progressKeys.exercises, queryFn: progressApi.trainedExercises });
}

/** Weekly volume per muscle group of the local week starting at `bounds.weekStart`. */
export function useWeeklyVolume(bounds: LocalWeekBounds) {
  return useQuery({ queryKey: progressKeys.weeklyVolume(bounds.weekStart), queryFn: () => progressApi.weeklyVolume(bounds) });
}

/** Disabled until an exercise is chosen. */
export function useExerciseProgress(catalogExerciseId: string | null) {
  return useQuery({
    queryKey: progressKeys.exercise(catalogExerciseId ?? ''),
    queryFn: () => progressApi.exercise(catalogExerciseId ?? ''),
    enabled: catalogExerciseId !== null,
  });
}
