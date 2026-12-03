import type { Database, Statement } from 'better-sqlite3';
import { normalizeSearch, type TrainedExercise } from '@gym/shared';
import type { ExerciseMatch, ExerciseSetRecord, ProgressRepository, RecordCandidateSet, WeeklyVolumeRow } from '../progress.repository.js';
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

interface CandidateRow {
  catalog_exercise_id: string;
  exercise_name: string;
  session_id: string;
  actual_weight: number | null;
  actual_reps: number;
}

interface WeekRow {
  muscle_group: string | null;
  week: 'current' | 'previous';
  sets: number;
  volume: number;
}

type Range = { userId: string; previousStart: string; currentStart: string; end: string };

/** The user's completed sets with reps; ls.catalog_exercise_id is the link saved with the set. */
const DONE_SETS_JOIN = `
  FROM logged_sets ls
  JOIN workout_sessions ws ON ws.id = ls.session_id`;
const DONE_SETS_WHERE = 'ws.user_id = @userId AND ls.completed = 1 AND ls.actual_reps IS NOT NULL';
const SET_COLUMNS = 'ls.session_id, ws.completed_at, r.name AS routine_name, wd.name AS day_name, ls.actual_weight, ls.actual_reps';
const ORIGIN_JOIN = `
  JOIN workout_days wd ON wd.id = ws.workout_day_id
  JOIN routines r ON r.id = wd.routine_id`;

/** Sets of `matchSql` in the most recent session that contains it. */
function lastSessionSql(matchSql: string): string {
  return `
    SELECT ${SET_COLUMNS}
    ${DONE_SETS_JOIN} ${ORIGIN_JOIN}
    WHERE ${DONE_SETS_WHERE} AND ${matchSql}
      AND ls.session_id = (
        SELECT ls.session_id ${DONE_SETS_JOIN}
        WHERE ${DONE_SETS_WHERE} AND ${matchSql}
        ORDER BY ws.completed_at DESC LIMIT 1)
    ORDER BY ls.set_number`;
}

export class SqliteProgressRepository implements ProgressRepository {
  private readonly stmt: {
    trained: Statement<{ userId: string }, TrainedRow>;
    sets: Statement<{ userId: string; catalogId: string }, SetRow>;
    lastByCatalog: Statement<{ userId: string; key: string }, SetRow>;
    lastByName: Statement<{ userId: string; key: string }, SetRow>;
    week: Statement<Range, WeekRow>;
    candidates: Statement<{ userId: string; sessionId: string }, CandidateRow>;
  };

  constructor(db: Database) {
    // Same key as the catalog (no accents, lowercase, single spaces) to match exercises by name.
    db.function('normalize_name', { deterministic: true }, (value: unknown) =>
      typeof value === 'string' ? normalizeSearch(value) : null,
    );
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
        SELECT ${SET_COLUMNS}
        ${DONE_SETS_JOIN} ${ORIGIN_JOIN}
        WHERE ${DONE_SETS_WHERE} AND ls.catalog_exercise_id = @catalogId
        ORDER BY ws.completed_at, ls.session_id, ls.set_number`),
      lastByCatalog: db.prepare(lastSessionSql('ls.catalog_exercise_id = @key')),
      lastByName: db.prepare(lastSessionSql('normalize_name(ls.exercise_name) = @key')),
      candidates: db.prepare(`
        SELECT ls.catalog_exercise_id, ls.exercise_name, ls.session_id, ls.actual_weight, ls.actual_reps
        ${DONE_SETS_JOIN}
        WHERE ${DONE_SETS_WHERE}
          AND ls.catalog_exercise_id IN (
            SELECT catalog_exercise_id FROM logged_sets WHERE session_id = @sessionId AND catalog_exercise_id IS NOT NULL)
          AND (ls.session_id = @sessionId
               OR ws.completed_at < (SELECT completed_at FROM workout_sessions WHERE id = @sessionId))`),
      // Effective sets only: completed, reps > 0 and not a warm-up.
      week: db.prepare(`
        SELECT c.muscle_group,
               CASE WHEN ws.completed_at >= @currentStart THEN 'current' ELSE 'previous' END AS week,
               COUNT(*) AS sets,
               SUM(COALESCE(ls.actual_weight, 0) * ls.actual_reps) AS volume
        ${DONE_SETS_JOIN}
        LEFT JOIN exercise_catalog c ON c.id = ls.catalog_exercise_id
        WHERE ${DONE_SETS_WHERE} AND ls.actual_reps > 0 AND ls.set_type <> 'warmup'
          AND ws.completed_at >= @previousStart AND ws.completed_at < @end
        GROUP BY c.muscle_group, week`),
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
    return this.stmt.sets.all({ userId, catalogId: catalogExerciseId }).map(toSetRecord);
  }

  async lastSessionSets(userId: string, match: ExerciseMatch): Promise<ExerciseSetRecord[]> {
    const rows =
      'catalogExerciseId' in match
        ? this.stmt.lastByCatalog.all({ userId, key: match.catalogExerciseId })
        : this.stmt.lastByName.all({ userId, key: normalizeSearch(match.name) });
    return rows.map(toSetRecord);
  }

  async recordCandidates(userId: string, sessionId: string): Promise<RecordCandidateSet[]> {
    return this.stmt.candidates.all({ userId, sessionId }).map((row) => ({
      catalogExerciseId: row.catalog_exercise_id,
      exerciseName: row.exercise_name,
      sessionId: row.session_id,
      weight: row.actual_weight,
      reps: row.actual_reps,
    }));
  }

  async weeklyVolume(userId: string, range: { previousStart: string; currentStart: string; end: string }): Promise<WeeklyVolumeRow[]> {
    return this.stmt.week.all({ userId, ...range }).map((row) => ({
      muscleGroup: row.muscle_group,
      week: row.week,
      sets: row.sets,
      volume: row.volume,
    }));
  }
}

function toSetRecord(row: SetRow): ExerciseSetRecord {
  return {
    sessionId: row.session_id,
    completedAt: row.completed_at,
    routineName: row.routine_name,
    dayName: row.day_name,
    weight: row.actual_weight,
    reps: row.actual_reps,
  };
}
