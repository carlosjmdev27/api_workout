import type { CatalogExercise, CatalogExerciseInput } from '@gym/shared';
import { request, requestVoid } from './http-client';

export const catalogApi = {
  /** Whole catalog: the combobox filters locally (instant, tolerant to bad gym wifi). */
  list: (): Promise<CatalogExercise[]> => request('GET', '/exercises/catalog'),

  create: (input: CatalogExerciseInput): Promise<CatalogExercise> =>
    request('POST', '/exercises/catalog', input),

  /** Only the user's own (custom) exercises. */
  listCustom: (): Promise<CatalogExercise[]> => request('GET', '/exercises/catalog/custom'),

  /** Also renames the routine exercises linked to it. */
  update: (id: string, input: CatalogExerciseInput): Promise<CatalogExercise> =>
    request('PUT', `/exercises/catalog/${encodeURIComponent(id)}`, input),

  /** Routine exercises that used it are kept (unlinked). */
  remove: (id: string): Promise<void> => requestVoid('DELETE', `/exercises/catalog/${encodeURIComponent(id)}`),
};
