import { randomUUID } from 'node:crypto';
import type { Database, Statement } from 'better-sqlite3';
import { isCountryCode, isSex, isUserRole, type User, type UserRole } from '@gym/shared';
import type {
  CreateUserResult,
  IdentityData,
  NewUserRecord,
  PersonalData,
  PhysicalData,
  SessionState,
  UniqueField,
  UpdateIdentityResult,
  UserRepository,
  UserWithHash,
  VerificationTicket,
} from '../user.repository.js';

interface UserRow {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  name: string;
  last_name: string | null;
  country: string | null;
  birth_date: string | null;
  height_cm: number | null;
  created_at: string;
  body_weight: number | null;
  sex: string | null;
  email_verified: number;
  token_version: number;
  role: string;
  is_active: number;
}

const COLS = `id, email, username, password_hash, name, last_name, country, birth_date, height_cm,
  created_at, body_weight, sex, email_verified, token_version, role, is_active`;

/** The CHECK only lets 'user' / 'admin' in; anything else is treated as the least privileged. */
export const roleOf = (value: string): UserRole => (isUserRole(value) ? value : 'user');

const toUser = (row: UserRow): User => ({
  id: row.id,
  email: row.email,
  username: row.username,
  name: row.name,
  lastName: row.last_name,
  // The CHECKs / schemas only let valid values in; the guards keep the types honest.
  country: row.country !== null && isCountryCode(row.country) ? row.country : null,
  birthDate: row.birth_date,
  heightCm: row.height_cm,
  createdAt: row.created_at,
  bodyWeight: row.body_weight,
  sex: row.sex !== null && isSex(row.sex) ? row.sex : null,
  role: roleOf(row.role),
});

/** Which UNIQUE column was violated ("UNIQUE constraint failed: users.username"), if any. */
function uniqueViolation(error: unknown): UniqueField | null {
  if (!(error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE')) return null;
  return error.message.includes('users.username') ? 'username' : 'email';
}

type InsertParams = Pick<UserRow, 'id' | 'email' | 'username' | 'password_hash' | 'name' | 'created_at' | 'email_verified'> & {
  tokenHash: string | null;
  expiresAt: number | null;
};

export class SqliteUserRepository implements UserRepository {
  private readonly db: Database;
  private readonly stmt: {
    findByIdentifier: Statement<{ identifier: string }, UserRow>;
    findById: Statement<[string], UserRow>;
    insert: Statement<InsertParams>;
    count: Statement<[], { n: number }>;
    claim: Statement<[string]>[];
    updatePersonal: Statement<PersonalData & { id: string }>;
    updatePhysical: Statement<PhysicalData & { id: string }>;
    updateIdentity: Statement<IdentityData & { id: string }>;
    updateIdentityReverify: Statement<IdentityData & VerificationTicket & { id: string }>;
    sessionState: Statement<[string], Pick<UserRow, 'token_version' | 'role' | 'is_active'>>;
    changePassword: Statement<{ id: string; hash: string }, { token_version: number }>;
    setVerification: Statement<VerificationTicket & { id: string }>;
    confirm: Statement<{ tokenHash: string; now: number }>;
    markVerified: Statement<[string]>;
  };

  constructor(db: Database) {
    this.db = db;
    this.stmt = {
      // Case-insensitive by construction: email, username and identifier are all stored /
      // validated in lowercase, so plain equality can use both UNIQUE indexes (LOWER() could not).
      findByIdentifier: db.prepare(`SELECT ${COLS} FROM users WHERE email = @identifier OR username = @identifier`),
      findById: db.prepare(`SELECT ${COLS} FROM users WHERE id = ?`),
      insert: db.prepare(
        `INSERT INTO users (id, email, username, password_hash, name, created_at, email_verified, verification_token, verification_expires)
         VALUES (@id, @email, @username, @password_hash, @name, @created_at, @email_verified, @tokenHash, @expiresAt)`,
      ),
      count: db.prepare('SELECT COUNT(*) AS n FROM users'),
      claim: [
        db.prepare('UPDATE routines SET user_id = ? WHERE user_id IS NULL'),
        db.prepare('UPDATE workout_sessions SET user_id = ? WHERE user_id IS NULL'),
        db.prepare('UPDATE exercise_catalog SET user_id = ? WHERE is_custom = 1 AND user_id IS NULL'),
      ],
      updatePersonal: db.prepare(
        'UPDATE users SET name = @name, last_name = @lastName, country = @country, birth_date = @birthDate, sex = @sex WHERE id = @id',
      ),
      updatePhysical: db.prepare('UPDATE users SET height_cm = @heightCm WHERE id = @id'),
      // UNIQUE indexes on email / username reject another account's value atomically.
      // A new email voids any pending reset link sent to the old one (SET reads the old row values).
      updateIdentity: db.prepare(
        `UPDATE users SET username = @username, email = @email,
           reset_token_hash = CASE WHEN email = @email THEN reset_token_hash END,
           reset_token_expires = CASE WHEN email = @email THEN reset_token_expires END
         WHERE id = @id`,
      ),
      updateIdentityReverify: db.prepare(
        `UPDATE users SET username = @username, email = @email, email_verified = 0,
           verification_token = @tokenHash, verification_expires = @expiresAt, token_version = token_version + 1,
           reset_token_hash = NULL, reset_token_expires = NULL
         WHERE id = @id`,
      ),
      sessionState: db.prepare('SELECT token_version, role, is_active FROM users WHERE id = ?'),
      // One statement = atomic: the new hash and the closed sessions go together.
      changePassword: db.prepare(
        `UPDATE users SET password_hash = @hash, token_version = token_version + 1,
           reset_token_hash = NULL, reset_token_expires = NULL
         WHERE id = @id RETURNING token_version`,
      ),
      setVerification: db.prepare(
        'UPDATE users SET verification_token = @tokenHash, verification_expires = @expiresAt WHERE id = @id AND email_verified = 0',
      ),
      confirm: db.prepare(
        `UPDATE users SET email_verified = 1, verification_token = NULL, verification_expires = NULL
         WHERE verification_token = @tokenHash AND verification_expires > @now`,
      ),
      markVerified: db.prepare(
        'UPDATE users SET email_verified = 1, verification_token = NULL, verification_expires = NULL WHERE id = ?',
      ),
    };
  }

  async findByIdentifier(identifier: string): Promise<UserWithHash | null> {
    const row = this.stmt.findByIdentifier.get({ identifier });
    if (!row) return null;
    return {
      ...toUser(row),
      passwordHash: row.password_hash,
      emailVerified: row.email_verified === 1,
      tokenVersion: row.token_version,
      isActive: row.is_active === 1,
    };
  }

  async findById(id: string): Promise<User | null> {
    const row = this.stmt.findById.get(id);
    return row ? toUser(row) : null;
  }

  async findSessionState(id: string): Promise<SessionState | null> {
    const row = this.stmt.sessionState.get(id);
    return row ? { tokenVersion: row.token_version, role: roleOf(row.role), isActive: row.is_active === 1 } : null;
  }

  async updatePersonal(id: string, data: PersonalData): Promise<User | null> {
    if (this.stmt.updatePersonal.run({ id, ...data }).changes === 0) return null;
    return this.findById(id);
  }

  async updatePhysical(id: string, data: PhysicalData): Promise<User | null> {
    if (this.stmt.updatePhysical.run({ id, ...data }).changes === 0) return null;
    return this.findById(id);
  }

  async updateIdentity(id: string, data: IdentityData, reverify: VerificationTicket | null): Promise<UpdateIdentityResult> {
    try {
      const result = reverify
        ? this.stmt.updateIdentityReverify.run({ id, ...data, ...reverify })
        : this.stmt.updateIdentity.run({ id, ...data });
      if (result.changes === 0) return { status: 'missing' };
    } catch (error) {
      const field = uniqueViolation(error);
      if (field) return { status: 'conflict', field };
      throw error;
    }
    const user = await this.findById(id);
    return user ? { status: 'updated', user } : { status: 'missing' };
  }

  async findPasswordHash(id: string): Promise<string | null> {
    return this.stmt.findById.get(id)?.password_hash ?? null;
  }

  async changePassword(id: string, passwordHash: string): Promise<number | null> {
    return this.stmt.changePassword.get({ id, hash: passwordHash })?.token_version ?? null;
  }

  async setVerification(id: string, ticket: VerificationTicket): Promise<void> {
    this.stmt.setVerification.run({ id, ...ticket });
  }

  async confirmEmail(tokenHash: string, now: number): Promise<boolean> {
    return this.stmt.confirm.run({ tokenHash, now }).changes > 0;
  }

  async markEmailVerified(id: string): Promise<void> {
    this.stmt.markVerified.run(id);
  }

  async create(record: NewUserRecord): Promise<CreateUserResult> {
    const row: InsertParams = {
      id: randomUUID(),
      email: record.email,
      username: record.username,
      password_hash: record.passwordHash,
      name: record.name,
      created_at: new Date().toISOString(),
      // No pending confirmation = created already verified (verification switched off).
      email_verified: record.verification ? 0 : 1,
      tokenHash: record.verification?.tokenHash ?? null,
      expiresAt: record.verification?.expiresAt ?? null,
    };
    try {
      // One transaction: two simultaneous first registrations cannot both claim the data.
      return this.db.transaction((): CreateUserResult => {
        this.stmt.insert.run(row);
        const isFirst = this.stmt.count.get()?.n === 1;
        if (isFirst) this.stmt.claim.forEach((statement) => statement.run(row.id));
        const created = this.stmt.findById.get(row.id);
        if (!created) throw new Error('User not found right after insert');
        return { status: 'created', user: toUser(created), claimedLegacyData: isFirst };
      })();
    } catch (error) {
      const field = uniqueViolation(error);
      if (field) return { status: 'conflict', field };
      throw error;
    }
  }
}
