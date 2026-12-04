import type { Request, RequestHandler } from 'express';
import { ForbiddenError } from '../errors/app-error.js';
import { sessionExpired, type AuthService } from '../services/auth.service.js';

const BEARER = /^Bearer ([A-Za-z0-9\-_.]+)$/;

/**
 * Requires `Authorization: Bearer <token>` and attaches `req.user = { id, role }`.
 * The id comes only from the verified token, never from the request body or params.
 */
export function authenticate(auth: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const match = BEARER.exec(req.headers.authorization ?? '');
    if (!match?.[1]) throw sessionExpired();
    req.user = await auth.authenticate(match[1]);
    next();
  };
}

/** Id of the authenticated user. Only valid behind `authenticate`. */
export function userIdOf(req: Request): string {
  if (!req.user) throw sessionExpired();
  return req.user.id;
}

/**
 * Only behind `authenticate`, which already rejected disabled accounts and read the role
 * from the database on this very request: anything but an admin -> 403.
 */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin') throw new ForbiddenError('FORBIDDEN', 'Administrators only');
  next();
};
