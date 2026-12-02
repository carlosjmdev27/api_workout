import type { Database } from 'better-sqlite3';
import { columnNames } from './schema-info.js';

/**
 * v9 — session revocation + password reset. ADD COLUMN only, each one only if
 * PRAGMA table_info does not list it yet (re-running is harmless; all data is kept).
 * - token_version: every JWT carries it; bumping it closes every session of the user.
 * - reset_token_hash / reset_token_expires: SHA-256 of the emailed reset token (never the
 *   token itself) + expiry in epoch ms. One pending reset per user; NULLs never collide.
 */
export function addSessionVersionAndPasswordReset(db: Database): void {
  const existing = columnNames(db, 'users');
  if (!existing.has('token_version')) {
    db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version >= 1)');
  }
  if (!existing.has('reset_token_hash')) db.exec('ALTER TABLE users ADD COLUMN reset_token_hash TEXT');
  if (!existing.has('reset_token_expires')) db.exec('ALTER TABLE users ADD COLUMN reset_token_expires INTEGER');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ux_users_reset_token_hash ON users (reset_token_hash)');
}
