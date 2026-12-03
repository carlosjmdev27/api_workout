import express, { type RequestHandler } from 'express';

/** Every JSON body is capped at 10 KB (rule 5.C) … */
const DEFAULT_LIMIT = '10kb';
/**
 * … except saving a workout: 60 sets + session note + one short note per exercise can reach
 * ~20 KB (Fase 23, exception agreed with the user). Only POST /api/sessions gets the bigger cap.
 */
const SESSION_LIMIT = '24kb';

export function jsonBodyParser(): RequestHandler {
  const standard = express.json({ limit: DEFAULT_LIMIT });
  const session = express.json({ limit: SESSION_LIMIT });
  return (req, res, next) => {
    // Express routing ignores case and a trailing slash: match the same way.
    const isSessionCreate = req.method === 'POST' && req.path.replace(/\/+$/, '').toLowerCase() === '/api/sessions';
    (isSessionCreate ? session : standard)(req, res, next);
  };
}
