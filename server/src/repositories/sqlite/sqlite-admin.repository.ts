import type { Database, Statement } from 'better-sqlite3';
import type { AdminUser } from '@gym/shared';
import type { AccountStatusChange, AdminCounts, AdminRepository } from '../admin.repository.js';
import { roleOf } from './sqlite-user.repository.js';

interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  name: string;
  role: string;
  is_active: number;
  email_verified: number;
  created_at: string;
  session_count: number;
}

interface CountsRow {
  total: number;
  active: number | null;
  verified: number | null;
  admins: number | null;
  routines: number;
  sessions: number;
}

/** Explicit allowlist of columns: password_hash and every token column stay out. */
const SELECT_USERS = `
  SELECT u.id, u.email, u.username, u.name, u.role, u.is_active, u.email_verified, u.created_at,
         (SELECT COUNT(*) FROM workout_sessions s WHERE s.user_id = u.id) AS session_count
  FROM users u`;

const toAdminUser = (row: AdminUserRow): AdminUser => ({
  id: row.id,
  email: row.email,
  username: row.username,
  name: row.name,
  role: roleOf(row.role),
  isActive: row.is_active === 1,
  emailVerified: row.email_verified === 1,
  createdAt: row.created_at,
  sessionCount: row.session_count,
});

interface StatusParams {
  id: string;
  /** 1 / 0, or null = keep the current value. */
  isActive: number | null;
  revoke: number;
}

export class SqliteAdminRepository implements AdminRepository {
  private readonly stmt: {
    counts: Statement<[], CountsRow>;
    list: Statement<[], AdminUserRow>;
    find: Statement<[string], AdminUserRow>;
    status: Statement<StatusParams>;
    promote: Statement<[string]>;
  };

  constructor(db: Database) {
    this.stmt = {
      counts: db.prepare(`
        SELECT COUNT(*) AS total, SUM(is_active) AS active, SUM(email_verified) AS verified,
               SUM(role = 'admin') AS admins,
               (SELECT COUNT(*) FROM routines) AS routines,
               (SELECT COUNT(*) FROM workout_sessions) AS sessions
        FROM users`),
      list: db.prepare(`${SELECT_USERS} ORDER BY u.created_at DESC`),
      find: db.prepare(`${SELECT_USERS} WHERE u.id = ?`),
      // One statement = atomic. SET reads the old row: only disabling an ACTIVE account bumps
      // the version (closes its sessions); revokeSessions always does.
      status: db.prepare(`
        UPDATE users SET
          is_active = COALESCE(@isActive, is_active),
          token_version = token_version + CASE WHEN @revoke = 1 OR (@isActive = 0 AND is_active = 1) THEN 1 ELSE 0 END
        WHERE id = @id`),
      // Only a verified, active account: whoever registers that email first cannot take the role.
      promote: db.prepare(`UPDATE users SET role = 'admin' WHERE email = ? AND email_verified = 1 AND is_active = 1`),
    };
  }

  async counts(): Promise<AdminCounts> {
    const row = this.stmt.counts.get();
    if (!row) throw new Error('COUNT query returned no row');
    return {
      // SUM over zero rows is NULL.
      users: { total: row.total, active: row.active ?? 0, verified: row.verified ?? 0, admins: row.admins ?? 0 },
      routines: row.routines,
      sessions: row.sessions,
    };
  }

  async listUsers(): Promise<AdminUser[]> {
    return this.stmt.list.all().map(toAdminUser);
  }

  async findUser(id: string): Promise<AdminUser | null> {
    const row = this.stmt.find.get(id);
    return row ? toAdminUser(row) : null;
  }

  async updateStatus(id: string, change: AccountStatusChange): Promise<AdminUser | null> {
    const isActive = change.isActive === undefined ? null : Number(change.isActive);
    const { changes } = this.stmt.status.run({ id, isActive, revoke: Number(change.revokeSessions) });
    return changes === 0 ? null : this.findUser(id);
  }

  async promoteByEmail(email: string): Promise<boolean> {
    // Emails are stored in lowercase.
    return this.stmt.promote.run(email.toLowerCase()).changes > 0;
  }
}
