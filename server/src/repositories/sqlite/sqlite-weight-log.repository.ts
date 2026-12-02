import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';
import type { WeightLog } from '@gym/shared';
import type { NewWeightLog, WeightLogChanges, WeightLogRepository, WeightLogWriteResult } from '../weight-log.repository.js';

interface LogRow {
  id: string;
  weight: number;
  recorded_at: string;
}

const toLog = (row: LogRow): WeightLog => ({ id: row.id, weight: row.weight, recordedAt: row.recorded_at });

/** UNIQUE (user_id, recorded_at): that day already has a weigh-in. */
function isDateTaken(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

export class SqliteWeightLogRepository implements WeightLogRepository {
  private readonly db: Database;
  private readonly stmt: {
    list: Statement<{ userId: string; limit: number }, LogRow>;
    insert: Statement<LogRow & { userId: string }>;
    findOwned: Statement<{ id: string; userId: string }, LogRow>;
    update: Statement<LogRow & { userId: string }>;
    remove: Statement<{ id: string; userId: string }>;
    setCurrent: Statement<[string]>;
  };

  constructor(db: Database) {
    this.db = db;
    this.stmt = {
      list: db.prepare(
        `SELECT id, weight, recorded_at FROM body_weight_logs
         WHERE user_id = @userId ORDER BY recorded_at DESC LIMIT @limit`,
      ),
      // unit is a legacy column (v8): always 'kg' since v10.
      insert: db.prepare(
        `INSERT INTO body_weight_logs (id, user_id, weight, unit, recorded_at) VALUES (@id, @userId, @weight, 'kg', @recorded_at)`,
      ),
      // user_id in every WHERE: nobody can read, edit or delete another user's entry by guessing its id.
      findOwned: db.prepare('SELECT id, weight, recorded_at FROM body_weight_logs WHERE id = @id AND user_id = @userId'),
      update: db.prepare('UPDATE body_weight_logs SET weight = @weight, recorded_at = @recorded_at WHERE id = @id AND user_id = @userId'),
      remove: db.prepare('DELETE FROM body_weight_logs WHERE id = @id AND user_id = @userId'),
      // Current body weight = newest weigh-in (NULL when none is left).
      setCurrent: db.prepare(
        `UPDATE users SET body_weight = (
           SELECT weight FROM body_weight_logs WHERE user_id = users.id ORDER BY recorded_at DESC LIMIT 1
         ) WHERE id = ?`,
      ),
    };
  }

  async listByUser(userId: string, limit: number): Promise<WeightLog[]> {
    return this.stmt.list.all({ userId, limit }).reverse().map(toLog);
  }

  async create(userId: string, log: NewWeightLog): Promise<WeightLogWriteResult> {
    const row: LogRow = { id: randomUUID(), weight: log.weight, recorded_at: log.recordedAt };
    return this.write(userId, () => {
      this.stmt.insert.run({ ...row, userId });
      return { status: 'saved', log: toLog(row) };
    });
  }

  async update(userId: string, logId: string, changes: WeightLogChanges): Promise<WeightLogWriteResult> {
    return this.write(userId, () => {
      const current = this.stmt.findOwned.get({ id: logId, userId });
      if (!current) return { status: 'missing' };
      const row: LogRow = {
        id: logId,
        weight: changes.weight ?? current.weight,
        recorded_at: changes.recordedAt ?? current.recorded_at,
      };
      this.stmt.update.run({ ...row, userId });
      return { status: 'saved', log: toLog(row) };
    });
  }

  async deleteOwned(userId: string, logId: string): Promise<boolean> {
    return this.db.transaction((): boolean => {
      if (this.stmt.remove.run({ id: logId, userId }).changes === 0) return false;
      this.stmt.setCurrent.run(userId);
      return true;
    })();
  }

  /** Runs a write + the current-weight refresh atomically; a taken day is reported, not thrown. */
  private write(userId: string, step: () => WeightLogWriteResult): WeightLogWriteResult {
    try {
      return this.db.transaction((): WeightLogWriteResult => {
        const result = step();
        if (result.status === 'saved') this.stmt.setCurrent.run(userId);
        return result;
      })();
    } catch (error) {
      if (isDateTaken(error)) return { status: 'date-taken' };
      throw error;
    }
  }
}
