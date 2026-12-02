import { rateLimit, type Options } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import type { ApiError } from '@gym/shared';

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 10;
/** Password reset emails: 5 / 15 min per IP (each one sends an email). */
const RESET_MAX_REQUESTS = 5;
/** Whole API: 120 requests / minute per IP, far above normal use (stops abuse and runaway loops). */
const API_WINDOW_MS = 60 * 1000;
const API_MAX_REQUESTS = 120;

const tooManyRequests: ApiError = {
  success: false,
  error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' },
};

function limiter(windowMs: number, limit: number, options: Partial<Pick<Options, 'skip' | 'skipSuccessfulRequests'>> = {}): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    ...options,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(tooManyRequests);
    },
  });
}

/**
 * Brute-force protection for the public auth endpoints: 10 attempts / 15 min per IP.
 * Login only counts failures, so the real owner is not locked out by their own logins.
 */
export function authRateLimit(countSuccess: boolean): RequestHandler {
  return limiter(AUTH_WINDOW_MS, AUTH_MAX_ATTEMPTS, { skipSuccessfulRequests: !countSuccess });
}

/** "Forgot password": every request counts (it may send an email). */
export function passwordResetRateLimit(): RequestHandler {
  return limiter(AUTH_WINDOW_MS, RESET_MAX_REQUESTS);
}

/** General limit for every /api request except the health check (Railway / Docker probes it). */
export function apiRateLimit(): RequestHandler {
  return limiter(API_WINDOW_MS, API_MAX_REQUESTS, { skip: (req) => req.path === '/health' });
}
