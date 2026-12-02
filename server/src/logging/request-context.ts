import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

/** What every log line of a request carries. Never the query string: it may hold tokens. */
export interface RequestContext {
  requestId: string;
  method: string;
  path: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** A client / proxy id is reused only if it is short and harmless (it ends up in the logs). */
const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Gives each request an id (X-Request-Id header, also in 5xx error bodies) and keeps it in
 * AsyncLocalStorage, so any log written while serving the request can include it.
 */
export function requestContext(): RequestHandler {
  return (req, res, next) => {
    const incoming = req.get('x-request-id');
    const requestId = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.set('X-Request-Id', requestId);
    storage.run({ requestId, method: req.method, path: req.path }, next);
  };
}

/** Context of the request being served, if any. */
export function currentRequest(): RequestContext | undefined {
  return storage.getStore();
}
