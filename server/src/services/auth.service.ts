import type {
  AuthResponse,
  IdentityUpdate,
  IdentityUpdateResponse,
  LoginInput,
  PasswordChange,
  PasswordChangeResponse,
  RegisterInput,
  RegisterResponse,
  User,
} from '@gym/shared';
import { AppError, BadRequestError, ConflictError, ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import type { UniqueField, UserRepository } from '../repositories/user.repository.js';
import type { AuthenticatedUser } from '../types/express.js';
import type { EmailDomainChecker } from './email-domain.service.js';
import type { PasswordService } from './password.service.js';
import type { TokenService } from './token.service.js';
import type { EmailVerificationService } from './verification.service.js';

export interface AuthOptions {
  allowRegistration: boolean;
  /** false: no confirmation email; new and pending accounts can log in directly. */
  requireEmailVerification: boolean;
}

export interface AuthDependencies {
  users: UserRepository;
  passwords: PasswordService;
  tokens: TokenService;
  verification: EmailVerificationService;
  emailDomains: EmailDomainChecker;
}

/** Same error for unknown account and wrong password: never reveal which one failed. */
const invalidCredentials = (): UnauthorizedError =>
  new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid credentials');

export const sessionExpired = (): UnauthorizedError =>
  new UnauthorizedError('UNAUTHORIZED', 'Missing, invalid or expired session');

/** The token is genuine but older than the last password / email change. */
const sessionRevoked = (): UnauthorizedError =>
  new UnauthorizedError('TOKEN_REVOKED', 'The session was closed for security reasons');

/** Login of a disabled account (403). */
const accountDisabled = (): ForbiddenError =>
  new ForbiddenError('ACCOUNT_DISABLED', 'This account has been disabled');

/** Token of a disabled account: 401 so the client ends the session at once. */
const accountDisabledSession = (): UnauthorizedError =>
  new UnauthorizedError('ACCOUNT_DISABLED', 'This account has been disabled');

const taken = (field: UniqueField): ConflictError =>
  field === 'username'
    ? new ConflictError('USERNAME_IN_USE', 'This username is already taken')
    : new ConflictError('EMAIL_IN_USE', 'An account with this email already exists');

/** Accounts: sign-up with email confirmation, login, session check and profile. */
export class AuthService {
  private readonly deps: AuthDependencies;
  private readonly options: AuthOptions;

  constructor(deps: AuthDependencies, options: AuthOptions) {
    this.deps = deps;
    this.options = options;
  }

  /**
   * Creates the account. With verification required (default) it starts UNVERIFIED and the
   * confirmation link is emailed; otherwise it is created verified and no email is sent.
   * The MX check applies in both modes. No session yet in either case.
   */
  async register(input: RegisterInput): Promise<RegisterResponse> {
    if (!this.options.allowRegistration) {
      throw new ForbiddenError('REGISTRATION_CLOSED', 'New accounts cannot be created');
    }
    await this.assertEmailCanReceiveMail(input.email);
    const required = this.options.requireEmailVerification;
    const pending = required ? this.deps.verification.newTicket() : null;
    const passwordHash = await this.deps.passwords.hash(input.password);
    const { name, username, email } = input; // The plain password never goes further than here.
    const created = await this.deps.users.create({ name, username, email, passwordHash, verification: pending?.ticket ?? null });
    if (created.status === 'conflict') throw taken(created.field);
    if (created.claimedLegacyData) {
      console.log(`First account created: existing routines and history assigned to user ${created.user.id}`);
    }
    const emailSent = pending ? await this.deps.verification.send(created.user, pending.token) : false;
    return { email: created.user.email, emailSent, verificationRequired: required };
  }

  /**
   * Email OR username + password. A correct password on an unconfirmed account -> 403,
   * unless verification is switched off: then the account is marked verified on the way in
   * (accounts created while it was required are not left locked out).
   */
  async login(input: LoginInput): Promise<AuthResponse> {
    const found = await this.deps.users.findByIdentifier(input.identifier);
    const ok = await this.deps.passwords.matches(input.password, found?.passwordHash ?? null);
    if (!found || !ok) throw invalidCredentials();
    // Only after the password check: this answer cannot be used to probe which accounts exist.
    if (!found.isActive) throw accountDisabled();
    if (!found.emailVerified) {
      if (this.options.requireEmailVerification) {
        throw new ForbiddenError('EMAIL_NOT_VERIFIED', 'Confirm your email address before logging in');
      }
      await this.deps.users.markEmailVerified(found.id);
    }
    // Explicit allowlist: the hash and other private columns never leave this service.
    const { id, email, username, name, lastName, country, birthDate, heightCm, createdAt, bodyWeight, sex, role } = found;
    const user: User = { id, email, username, name, lastName, country, birthDate, heightCm, createdAt, bodyWeight, sex, role };
    return { token: this.deps.tokens.sign(user.id, found.tokenVersion), user };
  }

  /**
   * Resolves a bearer token to an existing, active user and their current role (a deleted
   * user's token is useless). A token older than the user's last password / email change or
   * session revocation -> TOKEN_REVOKED; a disabled account -> ACCOUNT_DISABLED.
   */
  async authenticate(token: string): Promise<AuthenticatedUser> {
    const claims = this.deps.tokens.verify(token);
    if (!claims) throw sessionExpired();
    const state = await this.deps.users.findSessionState(claims.userId);
    if (state === null) throw sessionExpired();
    if (!state.isActive) throw accountDisabledSession();
    if (state.tokenVersion !== claims.tokenVersion) throw sessionRevoked();
    return { id: claims.userId, role: state.role };
  }

  async me(userId: string): Promise<User> {
    const user = await this.deps.users.findById(userId);
    if (!user) throw sessionExpired();
    return user;
  }

  /**
   * Login identity: username + email (normalized by the schema). A NEW email must have
   * mail servers too; another account's email or username -> 409. With verification
   * required, a new email must be confirmed again: it is emailed a link and every session
   * (this one too) is closed until then.
   */
  async updateIdentity(userId: string, input: IdentityUpdate): Promise<IdentityUpdateResponse> {
    const current = await this.me(userId);
    const emailChanged = input.email !== current.email;
    if (emailChanged) await this.assertEmailCanReceiveMail(input.email);
    const pending = emailChanged && this.options.requireEmailVerification ? this.deps.verification.newTicket() : null;
    const result = await this.deps.users.updateIdentity(userId, input, pending?.ticket ?? null);
    if (result.status === 'missing') throw sessionExpired();
    if (result.status === 'conflict') throw taken(result.field);
    const emailSent = pending ? await this.deps.verification.send(result.user, pending.token) : false;
    return { user: result.user, reverificationRequired: pending !== null, emailSent };
  }

  /**
   * Requires the current password and closes the other sessions. Answers 400 (not 401) when it is wrong: a 401 means
   * "your session is invalid" and the client would log the user out.
   */
  async changePassword(userId: string, input: PasswordChange): Promise<PasswordChangeResponse> {
    const hash = await this.deps.users.findPasswordHash(userId);
    if (hash === null) throw sessionExpired();
    if (!(await this.deps.passwords.matches(input.currentPassword, hash))) {
      throw new BadRequestError('INVALID_CURRENT_PASSWORD', 'The current password is incorrect');
    }
    // Closes every session; this device gets a new token so it stays logged in.
    const version = await this.deps.users.changePassword(userId, await this.deps.passwords.hash(input.newPassword));
    if (version === null) throw sessionExpired();
    return { token: this.deps.tokens.sign(userId, version) };
  }

  /** Rejects invented / mistyped domains (no MX). A DNS outage is a 503, not the user's fault. */
  private async assertEmailCanReceiveMail(email: string): Promise<void> {
    const check = await this.deps.emailDomains.check(email);
    if (check === 'no-mail') {
      throw new BadRequestError('EMAIL_DOMAIN_INVALID', 'The email domain cannot receive mail');
    }
    if (check === 'unavailable') {
      throw new AppError(503, 'EMAIL_CHECK_UNAVAILABLE', 'The email domain could not be checked, try again');
    }
  }
}
