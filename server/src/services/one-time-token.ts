import { createHash, randomBytes } from 'node:crypto';
import type { VerificationTicket } from '../repositories/user.repository.js';

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

/**
 * One-time link token: 32 random bytes (hex) go in the email; only their SHA-256 is
 * stored, so a leaked database cannot be used to follow the links.
 */
export function newOneTimeToken(ttlMs: number): { token: string; ticket: VerificationTicket } {
  const token = randomBytes(32).toString('hex');
  return { token, ticket: { tokenHash: sha256(token), expiresAt: Date.now() + ttlMs } };
}

/** For user data placed inside email HTML. */
export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
