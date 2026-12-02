import type { Database, Statement } from 'better-sqlite3';
import type { PasswordResetRepository } from '../password-reset.repository.js';
import type { VerificationTicket } from '../user.repository.js';

export class SqlitePasswordResetRepository implements PasswordResetRepository {
  private readonly stmt: {
    save: Statement<VerificationTicket & { id: string }>;
    valid: Statement<{ tokenHash: string; now: number }, { n: number }>;
    reset: Statement<{ tokenHash: string; now: number; hash: string }>;
  };

  constructor(db: Database) {
    this.stmt = {
      save: db.prepare('UPDATE users SET reset_token_hash = @tokenHash, reset_token_expires = @expiresAt WHERE id = @id'),
      valid: db.prepare(
        'SELECT COUNT(*) AS n FROM users WHERE reset_token_hash = @tokenHash AND reset_token_expires > @now',
      ),
      // A single UPDATE is atomic: two requests with the same token cannot both succeed.
      reset: db.prepare(
        `UPDATE users SET password_hash = @hash, reset_token_hash = NULL, reset_token_expires = NULL,
           token_version = token_version + 1, email_verified = 1, verification_token = NULL, verification_expires = NULL
         WHERE reset_token_hash = @tokenHash AND reset_token_expires > @now`,
      ),
    };
  }

  async saveResetToken(userId: string, ticket: VerificationTicket): Promise<void> {
    this.stmt.save.run({ id: userId, ...ticket });
  }

  async isResetTokenValid(tokenHash: string, now: number): Promise<boolean> {
    return (this.stmt.valid.get({ tokenHash, now })?.n ?? 0) > 0;
  }

  async resetPassword(tokenHash: string, now: number, passwordHash: string): Promise<boolean> {
    return this.stmt.reset.run({ tokenHash, now, hash: passwordHash }).changes > 0;
  }
}
