import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';
import type { AdminCatalogExercise, CatalogExerciseInput } from '@gym/shared';
import type { BaseCatalogRepository, BaseDeleteResult, BaseWriteResult } from '../base-catalog.repository.js';
import { CATALOG_COLS, toCatalogExercise, type CatalogRow } from './sqlite-catalog.repository.js';

interface AdminCatalogRow extends CatalogRow {
  in_use: number;
}

interface WriteParams {
  id: string;
  name: string;
  normalized: string;
  muscle: string;
  equipment: string | null;
}

const IN_USE = `(EXISTS (SELECT 1 FROM day_exercises d WHERE d.catalog_exercise_id = exercise_catalog.id)
  OR EXISTS (SELECT 1 FROM logged_sets l WHERE l.catalog_exercise_id = exercise_catalog.id))`;

const BASE = 'is_custom = 0';

const toAdminExercise = (row: AdminCatalogRow): AdminCatalogExercise => ({ ...toCatalogExercise(row), inUse: row.in_use === 1 });

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

/** Base catalog for admins. Name uniqueness among base exercises: UNIQUE index ux_catalog_base_name. */
export class SqliteBaseCatalogRepository implements BaseCatalogRepository {
  private readonly db: Database;
  private readonly stmt: {
    list: Statement<[], AdminCatalogRow>;
    find: Statement<[string], AdminCatalogRow>;
    normalizedName: Statement<[string], { n: string }>;
    insert: Statement<WriteParams & { createdAt: string }>;
    update: Statement<WriteParams>;
    renameLinked: Statement<{ id: string; name: string }>;
    tombstone: Statement<[string]>;
    untombstone: Statement<[string]>;
    remove: Statement<[string]>;
  };

  constructor(db: Database) {
    this.db = db;
    const select = `SELECT ${CATALOG_COLS}, ${IN_USE} AS in_use FROM exercise_catalog`;
    this.stmt = {
      list: db.prepare(`${select} WHERE ${BASE} ORDER BY name_normalized`),
      find: db.prepare(`${select} WHERE id = ? AND ${BASE}`),
      normalizedName: db.prepare('SELECT name_normalized AS n FROM exercise_catalog WHERE id = ?'),
      insert: db.prepare(`
        INSERT INTO exercise_catalog (id, name, name_normalized, muscle_group, equipment, is_custom, user_id, created_at)
        VALUES (@id, @name, @normalized, @muscle, @equipment, 0, NULL, @createdAt)`),
      update: db.prepare(`
        UPDATE exercise_catalog SET name = @name, name_normalized = @normalized, muscle_group = @muscle, equipment = @equipment
        WHERE id = @id AND ${BASE}`),
      renameLinked: db.prepare('UPDATE day_exercises SET name = @name WHERE catalog_exercise_id = @id'),
      tombstone: db.prepare('INSERT OR IGNORE INTO catalog_seed_tombstones (name_normalized) VALUES (?)'),
      // A name in use again is no longer "deleted": keeps the tombstone list consistent.
      untombstone: db.prepare('DELETE FROM catalog_seed_tombstones WHERE name_normalized = ?'),
      remove: db.prepare(`DELETE FROM exercise_catalog WHERE id = ? AND ${BASE}`),
    };
  }

  async list(): Promise<AdminCatalogExercise[]> {
    return this.stmt.list.all().map(toAdminExercise);
  }

  async create(input: CatalogExerciseInput, normalizedName: string): Promise<BaseWriteResult> {
    const id = randomUUID();
    return this.write(() => {
      this.stmt.insert.run({ ...this.params(id, input, normalizedName), createdAt: new Date().toISOString() });
      this.stmt.untombstone.run(normalizedName);
      return this.saved(id);
    });
  }

  async update(id: string, input: CatalogExerciseInput, normalizedName: string): Promise<BaseWriteResult> {
    return this.write(() => {
      if (!this.stmt.find.get(id)) return { status: 'missing' };
      const oldNormalized = this.stmt.normalizedName.get(id)?.n;
      this.stmt.update.run(this.params(id, input, normalizedName));
      if (oldNormalized !== undefined && oldNormalized !== normalizedName) this.stmt.tombstone.run(oldNormalized);
      this.stmt.untombstone.run(normalizedName);
      this.stmt.renameLinked.run({ id, name: input.name });
      return this.saved(id);
    });
  }

  async remove(id: string): Promise<BaseDeleteResult> {
    return this.db.transaction((): BaseDeleteResult => {
      const current = this.stmt.find.get(id);
      if (!current) return 'missing';
      if (current.in_use === 1) return 'in-use';
      const normalized = this.stmt.normalizedName.get(id)?.n;
      if (normalized !== undefined) this.stmt.tombstone.run(normalized);
      this.stmt.remove.run(id);
      return 'deleted';
    })();
  }

  private params(id: string, input: CatalogExerciseInput, normalized: string): WriteParams {
    return { id, name: input.name, normalized, muscle: input.muscleGroup, equipment: input.equipment ?? null };
  }

  private saved(id: string): BaseWriteResult {
    const row = this.stmt.find.get(id);
    if (!row) throw new Error(`Base exercise ${id} not found right after saving`);
    return { status: 'saved', exercise: toAdminExercise(row) };
  }

  /** One transaction; a duplicated base name (UNIQUE) is reported, never thrown. */
  private write(step: () => BaseWriteResult): BaseWriteResult {
    try {
      return this.db.transaction(step)();
    } catch (error) {
      if (isUniqueViolation(error)) return { status: 'conflict' };
      throw error;
    }
  }
}
