import type { Database, Statement } from 'better-sqlite3';
import type { ExportRepository, ExportSessionRecord, ExportSetRecord } from '../export.repository.js';

interface SessionRow {
  id: string;
  routine_name: string;
  day_name: string;
  started_at: string | null;
  completed_at: string;
  duration_seconds: number | null;
  notes: string | null;
}

interface SetRow {
  session_id: string;
  completed_at: string;
  routine_name: string;
  day_name: string;
  exercise_name: string;
  exercise_position: number;
  set_number: number;
  set_type: string;
  actual_weight: number | null;
  actual_reps: number | null;
  exercise_note: string | null;
}

const ORIGIN = `
  FROM workout_sessions ws
  JOIN workout_days wd ON wd.id = ws.workout_day_id
  JOIN routines r ON r.id = wd.routine_id`;

export class SqliteExportRepository implements ExportRepository {
  private readonly stmt: {
    sessions: Statement<[string], SessionRow>;
    sets: Statement<[string], SetRow>;
  };

  constructor(db: Database) {
    this.stmt = {
      sessions: db.prepare(`
        SELECT ws.id, r.name AS routine_name, wd.name AS day_name, ws.started_at, ws.completed_at,
               ws.duration_seconds, ws.notes
        ${ORIGIN}
        WHERE ws.user_id = ?
        ORDER BY ws.completed_at, ws.id`),
      sets: db.prepare(`
        SELECT ls.session_id, ws.completed_at, r.name AS routine_name, wd.name AS day_name,
               ls.exercise_name, ls.exercise_position, ls.set_number, ls.set_type, ls.actual_weight, ls.actual_reps,
               sen.notes AS exercise_note
        ${ORIGIN}
        JOIN logged_sets ls ON ls.session_id = ws.id
        LEFT JOIN session_exercise_notes sen
          ON sen.session_id = ls.session_id AND sen.exercise_position = ls.exercise_position
         AND sen.exercise_name = ls.exercise_name
        WHERE ws.user_id = ? AND ls.completed = 1
        ORDER BY ws.completed_at, ws.id, ls.exercise_position, ls.set_number`),
    };
  }

  async sessions(userId: string): Promise<ExportSessionRecord[]> {
    return this.stmt.sessions.all(userId).map((row) => ({
      id: row.id,
      routineName: row.routine_name,
      dayName: row.day_name,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      durationSeconds: row.duration_seconds,
      notes: row.notes,
    }));
  }

  async sets(userId: string): Promise<ExportSetRecord[]> {
    return this.stmt.sets.all(userId).map((row) => ({
      sessionId: row.session_id,
      completedAt: row.completed_at,
      routineName: row.routine_name,
      dayName: row.day_name,
      exerciseName: row.exercise_name,
      exercisePosition: row.exercise_position,
      setNumber: row.set_number,
      setType: row.set_type,
      weight: row.actual_weight,
      reps: row.actual_reps,
      exerciseNote: row.exercise_note,
    }));
  }
}
