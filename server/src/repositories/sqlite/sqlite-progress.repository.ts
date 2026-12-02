import type { Database, Statement } from 'better-sqlite3';
import type { TrainedExercise } from '@gym/shared';
import type { ExerciseSetRecord, ProgressRepository } from '../progress.repository.js';
import { toCatalogExercise, type CatalogRow } from './sqlite-catalog.repository.js';

interface TrainedRow extends CatalogRow {
  session_count: number;
  last_performed_at: string;
}

interface SetRow {
  session_id: string;
  completed_at: string;
  routine_name: string;
  day_name: string;
  actual_weight: number | null;
  actual_reps: number;
}

/** The user's completed sets with reps; ls.catalog_exercise_id is the link saved with the set. */
const DONE_SETS_JOIN = `
  FROM logged_sets ls
  JOIN workout_sessions ws ON ws.id = ls.session_id`;
const DONE_SETS_WHERE = 'ws.user_id = @userId AND ls.completed = 1 AND ls.actual_reps IS NOT NULL';

export class SqliteProgressRepository implements ProgressRepository {
  private readonly stmt: {
    trained: Statement<{ userId: string }, TrainedRow>;
    sets: Statement<{ userId: string; catalogId: string }, SetRow>;
  };

  constructor(db: Database) {
    this.stmt = {
      trained: db.prepare(`
        SELECT c.id, c.name, c.muscle_group, c.equipment, c.is_custom,
               COUNT(DISTINCT ls.session_id) AS session_count, MAX(ws.completed_at) AS last_performed_at
        ${DONE_SETS_JOIN}
        JOIN exercise_catalog c ON c.id = ls.catalog_exercise_id
        WHERE ${DONE_SETS_WHERE}
        GROUP BY c.id
        ORDER BY c.name_normalized`),
      sets: db.prepare(`
        SELECT ls.session_id, ws.completed_at, r.name AS routine_name, wd.name AS day_name, ls.actual_weight, ls.actual_reps
        ${DONE_SETS_JOIN}
        JOIN workout_days wd ON wd.id = ws.workout_day_id
        JOIN routines r ON r.id = wd.routine_id
        WHERE ${DONE_SETS_WHERE} AND ls.catalog_exercise_id = @catalogId
        ORDER BY ws.completed_at, ls.session_id, ls.set_number`),
    };
  }

  async listTrained(userId: string): Promise<TrainedExercise[]> {
    return this.stmt.trained.all({ userId }).map((row) => ({
      ...toCatalogExercise(row),
      sessionCount: row.session_count,
      lastPerformedAt: row.last_performed_at,
    }));
  }

  async setsOf(userId: string, catalogExerciseId: string): Promise<ExerciseSetRecord[]> {
    return this.stmt.sets.all({ userId, catalogId: catalogExerciseId }).map((row) => ({
      sessionId: row.session_id,
      completedAt: row.completed_at,
      routineName: row.routine_name,
      dayName: row.day_name,
      weight: row.actual_weight,
      reps: row.actual_reps,
    }));
  }
}
