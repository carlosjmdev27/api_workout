import type { IdentityUpdate, PersonalProfileUpdate, PhysicalProfileUpdate, User, UserRole } from '@gym/shared';

/** A user plus private columns, which never leave the auth services. */
export interface UserWithHash extends User {
  passwordHash: string;
  emailVerified: boolean;
  /** Goes into every JWT; bumping it closes every session of the user. */
  tokenVersion: number;
  /** false: disabled by an admin (cannot log in). */
  isActive: boolean;
}

/** What every authenticated request needs to know about its user (read on each request). */
export interface SessionState {
  tokenVersion: number;
  role: UserRole;
  isActive: boolean;
}

/** Pending one-time link (email confirmation / password reset): SHA-256 of the emailed token + expiry (epoch ms). */
export interface VerificationTicket {
  tokenHash: string;
  expiresAt: number;
}

export interface NewUserRecord {
  name: string;
  /** Already normalized (trimmed, lowercase). */
  username: string;
  email: string;
  passwordHash: string;
  /** Pending confirmation (account starts unverified), or null = created already verified. */
  verification: VerificationTicket | null;
}

/** Unique columns that another account may already use. */
export type UniqueField = 'email' | 'username';

export type CreateUserResult =
  | { status: 'created'; user: User; /** First account: took over the data created before login existed. */ claimedLegacyData: boolean }
  | { status: 'conflict'; field: UniqueField };

export type UpdateIdentityResult =
  | { status: 'updated'; user: User }
  | { status: 'conflict'; field: UniqueField }
  | { status: 'missing' };

/** Editable account data (already validated and normalized by the shared schemas). */
export type PersonalData = PersonalProfileUpdate;
export type PhysicalData = PhysicalProfileUpdate;
export type IdentityData = IdentityUpdate;

/** Persistence contract for accounts. */
export interface UserRepository {
  /** By email OR username (both stored in lowercase; compared case-insensitively). */
  findByIdentifier(identifier: string): Promise<UserWithHash | null>;
  findById(id: string): Promise<User | null>;
  /** Session version, role and status (see SessionState). null = the user does not exist. */
  findSessionState(id: string): Promise<SessionState | null>;
  /**
   * Creates the account atomically. If it is the first one, every row still without
   * owner (routines, sessions, custom exercises) is assigned to it in the same transaction.
   * UNIQUE violations (email / username) are reported, never thrown.
   */
  create(record: NewUserRecord): Promise<CreateUserResult>;
  /** Name, last name, country, birth date. null = the user does not exist. */
  updatePersonal(id: string, data: PersonalData): Promise<User | null>;
  /** Height (cm). null = the user does not exist. */
  updatePhysical(id: string, data: PhysicalData): Promise<User | null>;
  /**
   * Username + email, with UNIQUE checked atomically. With `reverify`, in the same statement:
   * the email becomes unverified with this pending confirmation and every session is closed.
   */
  updateIdentity(id: string, data: IdentityData, reverify: VerificationTicket | null): Promise<UpdateIdentityResult>;
  findPasswordHash(id: string): Promise<string | null>;
  /** New hash + closes every session. Returns the new session version (null = no such user). */
  changePassword(id: string, passwordHash: string): Promise<number | null>;
  /** Replaces the pending confirmation of an unverified account (resend). */
  setVerification(id: string, ticket: VerificationTicket): Promise<void>;
  /** Marks the email as verified if the token hash matches and has not expired. One use only. */
  confirmEmail(tokenHash: string, now: number): Promise<boolean>;
  /** Verified without a link (only when verification is switched off); clears any pending token. */
  markEmailVerified(id: string): Promise<void>;
}
