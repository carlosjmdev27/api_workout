import type { VerificationTicket } from './user.repository.js';

/** Persistence of password reset links (only the SHA-256 of the emailed token is stored). */
export interface PasswordResetRepository {
  /** Replaces any pending reset of this user (only the newest link works). */
  saveResetToken(userId: string, ticket: VerificationTicket): Promise<void>;
  /** A pending, not expired reset exists for this token hash. */
  isResetTokenValid(tokenHash: string, now: number): Promise<boolean>;
  /**
   * Atomically, only if the token is still valid: sets the new hash, consumes the token
   * (one use), closes every session and marks the email verified (the link proved access
   * to the inbox). false = invalid, expired or already used.
   */
  resetPassword(tokenHash: string, now: number, passwordHash: string): Promise<boolean>;
}
