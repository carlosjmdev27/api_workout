import type { CatalogExercise, CatalogExerciseInput, MuscleGroup } from '@gym/shared';

/**
 * Persistence contract for the exercise catalog. A user sees the base exercises
 * plus their own custom ones, never another user's.
 */
export interface CatalogRepository {
  /** Visible catalog (or one muscle group), alphabetical. Text matching is done by the service. */
  list(userId: string, muscleGroup?: MuscleGroup): Promise<CatalogExercise[]>;
  /** The entry, only if this user can see it. */
  findVisible(userId: string, id: string): Promise<CatalogExercise | null>;
  /**
   * Creates a custom exercise for the user. Returns null when the normalized name
   * already exists in the base list or among this user's exercises (checked atomically).
   */
  createCustom(userId: string, input: CatalogExerciseInput, normalizedName: string): Promise<CatalogExercise | null>;
  /** Only this user's custom exercises, alphabetical. */
  listCustom(userId: string): Promise<CatalogExercise[]>;
  /**
   * Edits one of the user's custom exercises; the new name is also given to the routine
   * exercises linked to it (history keeps its own snapshot). `conflict`: the normalized
   * name is a base exercise or another of the user's own.
   */
  updateCustom(userId: string, id: string, input: CatalogExerciseInput, normalizedName: string): Promise<CustomUpdateResult>;
  /** Deletes one of the user's custom exercises; linked routine exercises are kept, just unlinked (FK SET NULL). */
  deleteCustom(userId: string, id: string): Promise<boolean>;
}

export type CustomUpdateResult =
  | { status: 'updated'; exercise: CatalogExercise }
  | { status: 'conflict' }
  | { status: 'missing' };
