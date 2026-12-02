import type { Database } from 'better-sqlite3';
import { columnNames } from './schema-info.js';

// Frozen copies (an applied migration must never change).
const KG_PER_LB = 0.45359237;
const BODY_WEIGHT_MIN = 20;
const BODY_WEIGHT_MAX = 500;

/**
 * v10 — kg only, sex, one weigh-in per day.
 * - users.sex (ADD COLUMN only if PRAGMA table_info does not list it). weight_unit -> 'kg'
 *   for everyone: routine / session weights are only relabelled (they never stored a unit).
 * - body_weight_logs: entries recorded in lb are CONVERTED to kg (their unit is known), any
 *   that would leave the 20-500 kg range are dropped; recorded_at becomes the calendar day
 *   "YYYY-MM-DD" (UTC date of the old timestamp), keeping only the newest entry of each day;
 *   UNIQUE (user_id, recorded_at) enforces one weigh-in per day.
 * - users.body_weight is recomputed from the newest remaining entry (NULL if none is left).
 * - logged_sets.catalog_exercise_id: snapshot of the catalog link when the set was saved, so the
 *   global progression survives deleting / recreating the routine exercise. Backfilled from
 *   the routine exercises that still exist.
 * Re-running is harmless: every step is a no-op on already-normalized data.
 */
export function migrateToKilogramsAndDailyWeighIns(db: Database): void {
  if (!columnNames(db, 'users').has('sex')) {
    db.exec("ALTER TABLE users ADD COLUMN sex TEXT CHECK (sex IS NULL OR sex IN ('male', 'female'))");
  }
  db.exec("UPDATE users SET weight_unit = 'kg' WHERE weight_unit <> 'kg'");
  if (!columnNames(db, 'logged_sets').has('catalog_exercise_id')) {
    db.exec('ALTER TABLE logged_sets ADD COLUMN catalog_exercise_id TEXT REFERENCES exercise_catalog(id) ON DELETE SET NULL');
    db.exec(`UPDATE logged_sets SET catalog_exercise_id =
      (SELECT catalog_exercise_id FROM day_exercises de WHERE de.id = logged_sets.day_exercise_id)`);
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_logged_sets_catalog ON logged_sets (catalog_exercise_id)');

  db.prepare(
    `DELETE FROM body_weight_logs
     WHERE unit = 'lb' AND ROUND(weight * ${KG_PER_LB}, 1) NOT BETWEEN ${BODY_WEIGHT_MIN} AND ${BODY_WEIGHT_MAX}`,
  ).run();
  db.exec(`UPDATE body_weight_logs SET weight = ROUND(weight * ${KG_PER_LB}, 1), unit = 'kg' WHERE unit = 'lb'`);

  // Newest entry of each (user, day) survives; ties on the exact timestamp keep the highest rowid.
  db.exec(`
    DELETE FROM body_weight_logs WHERE rowid NOT IN (
      SELECT rowid FROM (
        SELECT rowid, ROW_NUMBER() OVER (
          PARTITION BY user_id, substr(recorded_at, 1, 10) ORDER BY recorded_at DESC, rowid DESC
        ) AS rank FROM body_weight_logs
      ) WHERE rank = 1
    );
    UPDATE body_weight_logs SET recorded_at = substr(recorded_at, 1, 10) WHERE length(recorded_at) > 10;
    DROP INDEX IF EXISTS idx_body_weight_logs_user_date;
    CREATE UNIQUE INDEX IF NOT EXISTS ux_body_weight_logs_user_date ON body_weight_logs (user_id, recorded_at);
  `);

  db.exec(`
    UPDATE users SET body_weight = (
      SELECT weight FROM body_weight_logs l WHERE l.user_id = users.id ORDER BY recorded_at DESC LIMIT 1
    )
  `);
}
