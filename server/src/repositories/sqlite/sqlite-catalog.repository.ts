import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';
import {
  isEquipment,
  isMuscleGroup,
  type CatalogExercise,
  type CatalogExerciseInput,
  type MuscleGroup,
} from '@gym/shared';
import type { CatalogRepository, CustomUpdateResult } from '../catalog.repository.js';

export interface CatalogRow {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
  is_custom: number;
}

interface UpdateParams {
  id: string;
  userId: string;
  name: string;
  normalized: string;
  muscle: string;
  equipment: string | null;
}

interface InsertParams {
  id: string;
  userId: string;
  name: string;
  normalized: string;
  muscle: string;
  equipment: string | null;
  createdAt: string;
}

export const CATALOG_COLS = 'id, name, muscle_group, equipment, is_custom';
const COLS = CATALOG_COLS;

/** The DB CHECK constraints guarantee valid values; this keeps the types honest. */
export function toCatalogExercise(row: CatalogRow): CatalogExercise {
  if (!isMuscleGroup(row.muscle_group)) throw new Error(`Unknown muscle_group: ${row.muscle_group}`);
  const equipment = row.equipment !== null && isEquipment(row.equipment) ? row.equipment : null;
  return { id: row.id, name: row.name, muscleGroup: row.muscle_group, equipment, isCustom: row.is_custom === 1 };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

/** Base entries plus the user's own custom ones. */
const VISIBLE = '(is_custom = 0 OR user_id = @userId)';

/** Only this user's own entries. */
const OWN_CUSTOM = 'is_custom = 1 AND user_id = @userId';

export class SqliteCatalogRepository implements CatalogRepository {
  private readonly db: Database;
  private readonly stmt: {
    list: Statement<{ userId: string; muscle: string | null }, CatalogRow>;
    findVisible: Statement<{ userId: string; id: string }, CatalogRow>;
    insert: Statement<InsertParams>;
    listCustom: Statement<{ userId: string }, CatalogRow>;
    findCustom: Statement<{ userId: string; id: string }, CatalogRow>;
    update: Statement<UpdateParams>;
    renameLinked: Statement<{ id: string; name: string }>;
    remove: Statement<{ userId: string; id: string }>;
  };

  constructor(db: Database) {
    this.db = db;
    this.stmt = {
      list: db.prepare(`
        SELECT ${COLS} FROM exercise_catalog
        WHERE ${VISIBLE} AND (@muscle IS NULL OR muscle_group = @muscle)
        ORDER BY name_normalized`),
      findVisible: db.prepare(`SELECT ${COLS} FROM exercise_catalog WHERE id = @id AND ${VISIBLE}`),
      // Same name as a base exercise -> 0 rows (NOT EXISTS); same name as one of the user's
      // own -> UNIQUE (user_id, name_normalized). Both are atomic, no check-then-insert race.
      insert: db.prepare(`
        INSERT INTO exercise_catalog (id, name, name_normalized, muscle_group, equipment, is_custom, user_id, created_at)
        SELECT @id, @name, @normalized, @muscle, @equipment, 1, @userId, @createdAt
        WHERE NOT EXISTS (SELECT 1 FROM exercise_catalog WHERE is_custom = 0 AND name_normalized = @normalized)`),
      listCustom: db.prepare(`SELECT ${COLS} FROM exercise_catalog WHERE ${OWN_CUSTOM} ORDER BY name_normalized`),
      findCustom: db.prepare(`SELECT ${COLS} FROM exercise_catalog WHERE id = @id AND ${OWN_CUSTOM}`),
      // Same atomic uniqueness rules as the insert (base name -> 0 rows; own name -> UNIQUE).
      update: db.prepare(`
        UPDATE exercise_catalog
        SET name = @name, name_normalized = @normalized, muscle_group = @muscle, equipment = @equipment
        WHERE id = @id AND ${OWN_CUSTOM}
          AND NOT EXISTS (SELECT 1 FROM exercise_catalog WHERE is_custom = 0 AND name_normalized = @normalized)`),
      renameLinked: db.prepare('UPDATE day_exercises SET name = @name WHERE catalog_exercise_id = @id'),
      remove: db.prepare(`DELETE FROM exercise_catalog WHERE id = @id AND ${OWN_CUSTOM}`),
    };
  }

  async list(userId: string, muscleGroup?: MuscleGroup): Promise<CatalogExercise[]> {
    return this.stmt.list.all({ userId, muscle: muscleGroup ?? null }).map(toCatalogExercise);
  }

  async findVisible(userId: string, id: string): Promise<CatalogExercise | null> {
    const row = this.stmt.findVisible.get({ userId, id });
    return row ? toCatalogExercise(row) : null;
  }

  async createCustom(userId: string, input: CatalogExerciseInput, normalizedName: string): Promise<CatalogExercise | null> {
    const id = randomUUID();
    try {
      const { changes } = this.stmt.insert.run({
        id,
        userId,
        name: input.name,
        normalized: normalizedName,
        muscle: input.muscleGroup,
        equipment: input.equipment ?? null,
        createdAt: new Date().toISOString(),
      });
      if (changes === 0) return null;
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
    const created = await this.findVisible(userId, id);
    if (!created) throw new Error(`Catalog exercise ${id} not found right after insert`);
    return created;
  }

  async listCustom(userId: string): Promise<CatalogExercise[]> {
    return this.stmt.listCustom.all({ userId }).map(toCatalogExercise);
  }

  async updateCustom(userId: string, id: string, input: CatalogExerciseInput, normalizedName: string): Promise<CustomUpdateResult> {
    const params: UpdateParams = {
      id,
      userId,
      name: input.name,
      normalized: normalizedName,
      muscle: input.muscleGroup,
      equipment: input.equipment ?? null,
    };
    try {
      return this.db.transaction((): CustomUpdateResult => {
        if (!this.stmt.findCustom.get({ userId, id })) return { status: 'missing' };
        if (this.stmt.update.run(params).changes === 0) return { status: 'conflict' };
        // Custom exercises are private, so every linked routine exercise belongs to this user.
        this.stmt.renameLinked.run({ id, name: input.name });
        const row = this.stmt.findCustom.get({ userId, id });
        if (!row) throw new Error(`Catalog exercise ${id} not found right after update`);
        return { status: 'updated', exercise: toCatalogExercise(row) };
      })();
    } catch (error) {
      if (isUniqueViolation(error)) return { status: 'conflict' };
      throw error;
    }
  }

  /** Linked routine exercises are kept, only unlinked (FK ON DELETE SET NULL). */
  async deleteCustom(userId: string, id: string): Promise<boolean> {
    return this.stmt.remove.run({ userId, id }).changes > 0;
  }
}
