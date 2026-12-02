import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';

interface ExerciseCopyRow {
  id: string;
  name: string;
  notes: string | null;
  position: number;
  catalog_exercise_id: string | null;
}

interface SetCopyRow {
  set_number: number;
  set_type: string;
  target_rep_min: number;
  target_rep_max: number;
  target_weight: number | null;
  target_rir: number | null;
}

/**
 * Copies a workout day (exercises with their catalog link and notes, and every planned set
 * with weights, rep ranges, RIR and set type) under fresh ids. History is never copied.
 * Call inside a transaction.
 */
export class TreeCopier {
  private readonly stmt: {
    insertDay: Statement<[string, string, string, number]>;
    exercisesOf: Statement<[string], ExerciseCopyRow>;
    insertExercise: Statement<[string, string, string, string | null, number, string | null]>;
    setsOf: Statement<[string], SetCopyRow>;
    insertSet: Statement<[string, string, number, string, number, number, number | null, number | null]>;
  };

  constructor(db: Database) {
    this.stmt = {
      insertDay: db.prepare('INSERT INTO workout_days (id, routine_id, name, position) VALUES (?, ?, ?, ?)'),
      exercisesOf: db.prepare(
        'SELECT id, name, notes, position, catalog_exercise_id FROM day_exercises WHERE workout_day_id = ? ORDER BY position',
      ),
      insertExercise: db.prepare(
        'INSERT INTO day_exercises (id, workout_day_id, name, notes, position, catalog_exercise_id) VALUES (?, ?, ?, ?, ?, ?)',
      ),
      setsOf: db.prepare(`
        SELECT set_number, set_type, target_rep_min, target_rep_max, target_weight, target_rir
        FROM planned_sets WHERE day_exercise_id = ? ORDER BY set_number`),
      insertSet: db.prepare(`
        INSERT INTO planned_sets (id, day_exercise_id, set_number, set_type,
          target_rep_min, target_rep_max, target_weight, target_rir)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
    };
  }

  /** Creates the copy of `sourceDayId` in `routineId` at `position`; returns its id. */
  copyDay(sourceDayId: string, routineId: string, name: string, position: number): string {
    const dayId = randomUUID();
    this.stmt.insertDay.run(dayId, routineId, name, position);
    for (const exercise of this.stmt.exercisesOf.all(sourceDayId)) {
      const exerciseId = randomUUID();
      this.stmt.insertExercise.run(exerciseId, dayId, exercise.name, exercise.notes, exercise.position, exercise.catalog_exercise_id);
      for (const set of this.stmt.setsOf.all(exercise.id)) {
        this.stmt.insertSet.run(
          randomUUID(), exerciseId, set.set_number, set.set_type,
          set.target_rep_min, set.target_rep_max, set.target_weight, set.target_rir,
        );
      }
    }
    return dayId;
  }
}
