import { LIMITS, type ResetPasswordInput } from '@gym/shared';
import { BadRequestError } from '../errors/app-error.js';
import type { PasswordResetRepository } from '../repositories/password-reset.repository.js';
import type { UserRepository } from '../repositories/user.repository.js';
import type { EmailSender } from './email.service.js';
import { escapeHtml, newOneTimeToken, sha256 } from './one-time-token.js';
import type { PasswordService } from './password.service.js';

export interface PasswordResetDependencies {
  users: UserRepository;
  resets: PasswordResetRepository;
  passwords: PasswordService;
  sender: EmailSender;
  /** Origin of the web (the link opens the /reset-password page). */
  webUrl: string;
}

const TTL_MS = LIMITS.PASSWORD_RESET_TTL_MINUTES * 60 * 1000;

const invalidToken = (): BadRequestError =>
  new BadRequestError('INVALID_OR_EXPIRED_RESET_TOKEN', 'The reset link is invalid, expired or already used');

/** Forgotten password: emailed one-time link (1 h) -> new password, every session closed. */
export class PasswordResetService {
  private readonly deps: PasswordResetDependencies;
  private readonly webUrl: string;

  constructor(deps: PasswordResetDependencies) {
    this.deps = deps;
    this.webUrl = deps.webUrl.replace(/\/+$/, '');
  }

  /**
   * Emails a reset link if the email belongs to a VERIFIED account. Silent otherwise and
   * not awaited by the caller: neither the answer nor its timing reveals registered emails.
   */
  async request(email: string): Promise<void> {
    const user = await this.deps.users.findByIdentifier(email);
    // findByIdentifier also matches usernames; an email always has "@", a username never.
    if (!user || user.email !== email || !user.emailVerified) return;
    const { token, ticket } = newOneTimeToken(TTL_MS);
    await this.deps.resets.saveResetToken(user.id, ticket);
    await this.send(user, token);
  }

  /** Sets the new password if the token is valid; 400 otherwise. */
  async reset(input: ResetPasswordInput): Promise<void> {
    const tokenHash = sha256(input.token);
    // Checked first so invalid tokens do not cost a bcrypt hash.
    if (!(await this.deps.resets.isResetTokenValid(tokenHash, Date.now()))) throw invalidToken();
    const passwordHash = await this.deps.passwords.hash(input.newPassword);
    // Re-checked atomically by the UPDATE (the token may expire or be used meanwhile).
    if (!(await this.deps.resets.resetPassword(tokenHash, Date.now(), passwordHash))) throw invalidToken();
  }

  private async send(user: { name: string; email: string }, token: string): Promise<void> {
    const link = `${this.webUrl}/reset-password?token=${token}`;
    const name = escapeHtml(user.name);
    const minutes = LIMITS.PASSWORD_RESET_TTL_MINUTES;
    await this.deps.sender.send({
      to: user.email,
      toName: user.name,
      subject: 'Restablece tu contraseña de AuraWorkout',
      text: `Hola ${user.name}:\n\nPara elegir una contraseña nueva en AuraWorkout, abre este enlace:\n${link}\n\nEl enlace caduca en ${minutes} minutos y solo sirve una vez. Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambiará.`,
      html: `<p>Hola ${name}:</p><p>Para elegir una contraseña nueva en <strong>AuraWorkout</strong>, pulsa el botón:</p>
<p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#4d7c0f;color:#fff;border-radius:8px;text-decoration:none;font-weight:600">Restablecer contraseña</a></p>
<p style="color:#64748b;font-size:13px">El enlace caduca en ${minutes} minutos y solo sirve una vez. Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambiará.</p>`,
    });
  }
}
