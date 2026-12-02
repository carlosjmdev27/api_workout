import { useQuery } from '@tanstack/react-query';
import { progressApi } from '../../services/progress.api';

/** Root "progress": refetched when a workout is saved or a custom exercise changes. */
export const progressKeys = {
  exercises: ['progress', 'exercises'] as const,
  exercise: (catalogExerciseId: string) => ['progress', 'exercises', catalogExerciseId] as const,
};

export function useTrainedExercises() {
  return useQuery({ queryKey: progressKeys.exercises, queryFn: progressApi.trainedExercises });
}

/** Disabled until an exercise is chosen. */
export function useExerciseProgress(catalogExerciseId: string | null) {
  return useQuery({
    queryKey: progressKeys.exercise(catalogExerciseId ?? ''),
    queryFn: () => progressApi.exercise(catalogExerciseId ?? ''),
    enabled: catalogExerciseId !== null,
  });
}
