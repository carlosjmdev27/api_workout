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

/** A completed set of a catalog exercise done in a session, or in an earlier one (record check). */
export interface RecordCandidateSet {
  catalogExerciseId: string;
  /** Name saved with the set. */
  exerciseName: string;
  sessionId: string;
  weight: number | null;
  reps: number;
}

/** How a routine exercise is found in the history: its catalog link, or else its name. */
export type ExerciseMatch = { catalogExerciseId: string } | { name: string };

/** Effective sets of one muscle group (null = no catalog link) in one of the two weeks. */
export interface WeeklyVolumeRow {
  muscleGroup: string | null;
  week: 'current' | 'previous';
  sets: number;
  volume: number;
}

/**
 * Read-only queries for the global progression: completed sets (logged_sets) of the user's
 * sessions, grouped by the catalog exercise saved with each set (snapshot, v10), whatever
 * routine / day they come from. Sets saved without a catalog link (or whose custom exercise
 * was deleted) are left out of the per-exercise progression.
 */
export interface ProgressRepository {
  /** Catalog exercises trained at least once, alphabetical. */
  listTrained(userId: string): Promise<TrainedExercise[]>;
  /** Every completed set of that catalog exercise, oldest session first. */
  setsOf(userId: string, catalogExerciseId: string): Promise<ExerciseSetRecord[]>;
  /** Completed sets of the exercise in the latest session that has any (empty if never done). */
  lastSessionSets(userId: string, match: ExerciseMatch): Promise<ExerciseSetRecord[]>;
  /**
   * Completed sets of the catalog exercises done in `sessionId`: those of that session plus those
   * of the user's sessions completed before it (any routine).
   */
  recordCandidates(userId: string, sessionId: string): Promise<RecordCandidateSet[]>;
  /**
   * Effective sets (no warm-ups, reps > 0) and volume per muscle group of the sessions completed
   * in [previousStart, end): 'previous' before currentStart, 'current' from it. ISO instants.
   */
  weeklyVolume(userId: string, range: { previousStart: string; currentStart: string; end: string }): Promise<WeeklyVolumeRow[]>;
}
