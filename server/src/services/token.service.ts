import jwt from 'jsonwebtoken';

/** 7 days: comfortable for personal use at the gym (PROJECT_SPEC §12). */
export const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

const ALGORITHM = 'HS256';
/** Tokens signed before v9 carry no version: they count as the initial one (1). */
const INITIAL_VERSION = 1;

export interface SessionClaims {
  userId: string;
  /** Must match users.token_version, or the session was revoked. */
  tokenVersion: number;
}

/** Signs and verifies session tokens. The payload carries the user id and session version. */
export class TokenService {
  private readonly secret: string;

  constructor(secret: string) {
    this.secret = secret;
  }

  sign(userId: string, tokenVersion: number): string {
    return jwt.sign({ userId, tokenVersion }, this.secret, { algorithm: ALGORITHM, expiresIn: TOKEN_TTL_SECONDS });
  }

  /** The claims, or null if the token is malformed, tampered with or expired. */
  verify(token: string): SessionClaims | null {
    try {
      // Pinning the algorithm rejects "alg: none" and algorithm-confusion tokens.
      const payload = jwt.verify(token, this.secret, { algorithms: [ALGORITHM] });
      if (typeof payload !== 'object' || typeof payload.userId !== 'string') return null;
      const version: unknown = payload.tokenVersion;
      if (version === undefined) return { userId: payload.userId, tokenVersion: INITIAL_VERSION };
      return typeof version === 'number' && Number.isInteger(version) ? { userId: payload.userId, tokenVersion: version } : null;
    } catch {
      return null;
    }
  }
}
