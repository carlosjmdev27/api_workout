import type { TrainedExercise } from '@gym/shared';

/** One completed set of an exercise, with the session it belongs to. */
export interface ExerciseSetRecord {
  sessionId: string;
  completedAt: string;
  routineName: string;
  dayName: string;
  weight: number | null;
  reps: number;
}

/**
 * Read-only queries for the global progression: completed sets (logged_sets) of the user's
 * sessions, grouped by the catalog exercise saved with each set (snapshot, v10), whatever
 * routine / day they come from. Sets saved without a catalog link (or whose custom exercise
 * was deleted) are left out.
 */
export interface ProgressRepository {
  /** Catalog exercises trained at least once, alphabetical. */
  listTrained(userId: string): Promise<TrainedExercise[]>;
  /** Every completed set of that catalog exercise, oldest session first. */
  setsOf(userId: string, catalogExerciseId: string): Promise<ExerciseSetRecord[]>;
}
