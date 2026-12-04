import type { Database } from 'better-sqlite3';
import { columnNames } from './schema-info.js';

/**
 * v12 — administration (Fase 24). ADD COLUMN only, each one only if PRAGMA table_info does
 * not list it yet (re-running is harmless; every row is kept, as a normal active user).
 * - users.role: 'user' | 'admin'. Only ADMIN_EMAIL (at startup) can make an admin.
 * - users.is_active: 0 = disabled account (cannot log in, its tokens are rejected).
 * - catalog_seed_tombstones: normalized names of base exercises an admin deleted or renamed,
 *   so the startup seed does not bring them back.
 */
export function addAdminRoleAndAccountStatus(db: Database): void {
  const existing = columnNames(db, 'users');
  if (!existing.has('role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))`);
  }
  if (!existing.has('is_active')) {
    db.exec('ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
  }
  db.exec('CREATE TABLE IF NOT EXISTS catalog_seed_tombstones (name_normalized TEXT PRIMARY KEY)');
}
