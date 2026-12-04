import type { AdminCatalogExercise, AdminOverview, AdminUser, CatalogExerciseInput, UserStatusUpdate } from '@gym/shared';
import { request, requestVoid } from './http-client';

/** /api/admin: only answers to accounts with role 'admin' (403 otherwise). */
export const adminApi = {
  overview: (): Promise<AdminOverview> => request('GET', '/admin/overview'),

  users: (): Promise<AdminUser[]> => request('GET', '/admin/users'),

  /** Enable / disable the account and / or close all its sessions. */
  updateStatus: (userId: string, input: UserStatusUpdate): Promise<AdminUser> =>
    request('PATCH', `/admin/users/${encodeURIComponent(userId)}/status`, input),

  /** Base (global) exercises only. */
  catalog: (): Promise<AdminCatalogExercise[]> => request('GET', '/admin/catalog'),

  createExercise: (input: CatalogExerciseInput): Promise<AdminCatalogExercise> => request('POST', '/admin/catalog', input),

  updateExercise: (id: string, input: CatalogExerciseInput): Promise<AdminCatalogExercise> =>
    request('PUT', `/admin/catalog/${encodeURIComponent(id)}`, input),

  /** 409 CATALOG_EXERCISE_IN_USE when routines or history point to it. */
  deleteExercise: (id: string): Promise<void> => requestVoid('DELETE', `/admin/catalog/${encodeURIComponent(id)}`),
};
