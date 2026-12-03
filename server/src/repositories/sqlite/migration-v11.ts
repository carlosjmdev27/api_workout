import type { Database } from 'better-sqlite3';

// Frozen copy (an applied migration must never change).
const EXERCISE_NOTE_MAX = 140;

/**
 * v11 — short note per exercise of a workout session. Like logged_sets, the exercise name and
 * position are a snapshot, and day_exercise_id becomes NULL if the routine exercise is deleted.
 * At most one note per exercise and session. Only creates new objects (IF NOT EXISTS): safe to re-run.
 */
export function addSessionExerciseNotes(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS session_exercise_notes (
      id                TEXT PRIMARY KEY,
      session_id        TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
      day_exercise_id   TEXT REFERENCES day_exercises(id) ON DELETE SET NULL,
      exercise_name     TEXT NOT NULL,
      exercise_position INTEGER NOT NULL CHECK (exercise_position > 0),
      notes             TEXT NOT NULL CHECK (length(notes) BETWEEN 1 AND ${EXERCISE_NOTE_MAX})
    );
    CREATE INDEX IF NOT EXISTS idx_session_exercise_notes_session
      ON session_exercise_notes (session_id, exercise_position);
  `);
}
