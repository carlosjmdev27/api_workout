import type { AdminCatalogExercise, CatalogExerciseInput } from '@gym/shared';

export type BaseWriteResult =
  | { status: 'saved'; exercise: AdminCatalogExercise }
  | { status: 'conflict' }
  | { status: 'missing' };

export type BaseDeleteResult = 'deleted' | 'in-use' | 'missing';

/** Persistence contract of the base (global) exercise catalog, managed by admins. */
export interface BaseCatalogRepository {
  /** Base exercises only, alphabetical, with whether anything points to them. */
  list(): Promise<AdminCatalogExercise[]>;
  /** `conflict`: another base exercise already has this normalized name. */
  create(input: CatalogExerciseInput, normalizedName: string): Promise<BaseWriteResult>;
  /**
   * Edits a base exercise; the routine exercises linked to it (any user) get the new name,
   * the history keeps its snapshot. A renamed seed name is not seeded again on startup.
   */
  update(id: string, input: CatalogExerciseInput, normalizedName: string): Promise<BaseWriteResult>;
  /** Only when nothing points to it (routines, history), so no progression is lost. Not seeded again. */
  remove(id: string): Promise<BaseDeleteResult>;
}
