import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';
import type {
  Routine,
  RoutineDetail,
  RoutineInput,
  RoutineSummary,
  RoutineUpdate,
} from '@gym/shared';
import type { RoutineRepository } from '../routine.repository.js';
import { toRoutine, toRoutineSummary, type RoutineRow, type RoutineSummaryRow } from './rows.js';
import { TreeCopier } from './tree-copier.js';
import { TreeReader } from './tree-reader.js';

const ROUTINE_COLUMNS = 'id, name, description, created_at, updated_at';

interface RoutineWriteParams {
  id: string;
  name: string;
  description: string | null;
  updatedAt: string;
}

interface RoutineStatements {
  findAll: Statement<[string], RoutineSummaryRow>;
  findById: Statement<[string], RoutineRow>;
  insert: Statement<RoutineWriteParams & { createdAt: string; userId: string }>;
  update: Statement<RoutineWriteParams>;
  delete: Statement<[string]>;
  daysOf: Statement<[string], { id: string; name: string; position: number }>;
}

/** SQLite implementation. All SQL uses bound parameters (no string concatenation of input). */
export class SqliteRoutineRepository implements RoutineRepository {
  private readonly db: Database;
  private readonly stmt: RoutineStatements;
  private readonly tree: TreeReader;
  private readonly copier: TreeCopier;

  constructor(db: Database) {
    this.db = db;
    this.tree = new TreeReader(db);
    this.copier = new TreeCopier(db);
    this.stmt = {
      findAll: db.prepare(`
        SELECT r.id, r.name, r.description, r.created_at, r.updated_at,
               COUNT(d.id) AS day_count
        FROM routines r
        LEFT JOIN workout_days d ON d.routine_id = r.id
        WHERE r.user_id = ?
        GROUP BY r.id
        ORDER BY r.updated_at DESC`),
      findById: db.prepare(`SELECT ${ROUTINE_COLUMNS} FROM routines WHERE id = ?`),
      insert: db.prepare(`
        INSERT INTO routines (${ROUTINE_COLUMNS}, user_id)
        VALUES (@id, @name, @description, @createdAt, @updatedAt, @userId)`),
      update: db.prepare(`
        UPDATE routines SET name = @name, description = @description, updated_at = @updatedAt
        WHERE id = @id`),
      // ON DELETE CASCADE removes days, exercises, sets, sessions and logged sets.
      delete: db.prepare('DELETE FROM routines WHERE id = ?'),
      daysOf: db.prepare('SELECT id, name, position FROM workout_days WHERE routine_id = ? ORDER BY position'),
    };
  }

  async findAll(userId: string): Promise<RoutineSummary[]> {
    return this.stmt.findAll.all(userId).map(toRoutineSummary);
  }

  async findById(id: string): Promise<RoutineDetail | null> {
    return this.findDetail(id);
  }

  async create(userId: string, input: RoutineInput): Promise<RoutineDetail> {
    const id = randomUUID();
    const now = new Date().toISOString();
    this.stmt.insert.run({
      id,
      userId,
      name: input.name,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now,
    });
    const created = this.findDetail(id);
    if (!created) throw new Error(`Routine ${id} not found right after insert`);
    return created;
  }

  async update(id: string, input: RoutineUpdate): Promise<Routine | null> {
    return this.db.transaction((): Routine | null => {
      const current = this.stmt.findById.get(id);
      if (!current) return null;

      const params: RoutineWriteParams = {
        id,
        name: input.name ?? current.name,
        description: input.description === undefined ? current.description : input.description,
        updatedAt: new Date().toISOString(),
      };
      this.stmt.update.run(params);
      return toRoutine({ ...current, ...params, updated_at: params.updatedAt });
    })();
  }

  async delete(id: string): Promise<boolean> {
    // One statement + FK cascades: SQLite runs it atomically.
    return this.db.transaction((): boolean => this.stmt.delete.run(id).changes > 0)();
  }

  async duplicate(userId: string, sourceId: string, name: string): Promise<RoutineDetail | null> {
    const id = randomUUID();
    const copied = this.db.transaction((): boolean => {
      const source = this.stmt.findById.get(sourceId);
      if (!source) return false;
      const now = new Date().toISOString();
      this.stmt.insert.run({ id, userId, name, description: source.description, createdAt: now, updatedAt: now });
      for (const day of this.stmt.daysOf.all(sourceId)) this.copier.copyDay(day.id, id, day.name, day.position);
      return true;
    })();
    return copied ? this.findDetail(id) : null;
  }

  private findDetail(id: string): RoutineDetail | null {
    const row = this.stmt.findById.get(id);
    if (!row) return null;
    return { ...toRoutine(row), days: this.tree.daysOfRoutine(id) };
  }
}
