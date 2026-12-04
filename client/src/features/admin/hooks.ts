import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CatalogExerciseInput, UserStatusUpdate } from '@gym/shared';
import { adminApi } from '../../services/admin.api';

export const adminKeys = {
  overview: ['admin', 'overview'] as const,
  users: ['admin', 'users'] as const,
  catalog: ['admin', 'catalog'] as const,
};

export const useAdminOverview = () => useQuery({ queryKey: adminKeys.overview, queryFn: adminApi.overview });
export const useAdminUsers = () => useQuery({ queryKey: adminKeys.users, queryFn: adminApi.users });
export const useAdminCatalog = () => useQuery({ queryKey: adminKeys.catalog, queryFn: adminApi.catalog });

/** Account changes move the overview figures too. */
export function useUpdateUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: UserStatusUpdate }) => adminApi.updateStatus(userId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });
}

/** The base catalog is read by everyone's search, routines and progression: refetch all of it. */
function useBaseCatalogWrite<T>(mutationFn: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      queryClient.invalidateQueries({ predicate: ({ queryKey }) => ['admin', 'catalog', 'routines', 'days', 'progress'].includes(String(queryKey[0])) }),
  });
}

export const useCreateBaseExercise = () => useBaseCatalogWrite((input: CatalogExerciseInput) => adminApi.createExercise(input));

export const useUpdateBaseExercise = () =>
  useBaseCatalogWrite(({ id, input }: { id: string; input: CatalogExerciseInput }) => adminApi.updateExercise(id, input));

export const useDeleteBaseExercise = () => useBaseCatalogWrite((id: string) => adminApi.deleteExercise(id));
