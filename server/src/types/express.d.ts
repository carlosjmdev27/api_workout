import type { UserRole } from '@gym/shared';

// Adds the authenticated user to Express requests (set by the authenticate middleware).
export interface AuthenticatedUser {
  id: string;
  /** Read from the database on every request: a demoted admin loses access at once. */
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}
