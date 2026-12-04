import type { AdminUser } from '@gym/shared';

/** Counts of the administration overview (the email configuration is added by the service). */
export interface AdminCounts {
  users: { total: number; active: number; verified: number; admins: number };
  routines: number;
  sessions: number;
}

/** Account changes an admin can make. revokeSessions: close every session of the account. */
export interface AccountStatusChange {
  /** undefined = keep the current value. */
  isActive: boolean | undefined;
  revokeSessions: boolean;
}

/** Persistence contract of the administration panel. Never exposes hashes nor tokens. */
export interface AdminRepository {
  counts(): Promise<AdminCounts>;
  /** Every account, newest first, with its number of completed sessions. */
  listUsers(): Promise<AdminUser[]>;
  findUser(id: string): Promise<AdminUser | null>;
  /**
   * Applies the change atomically. Disabling an active account also closes its sessions,
   * so enabling it again later does not revive old tokens. null = no such user.
   */
  updateStatus(id: string, change: AccountStatusChange): Promise<AdminUser | null>;
  /** Makes the verified, active account with this email an admin (ADMIN_EMAIL at startup). false = none. */
  promoteByEmail(email: string): Promise<boolean>;
}
