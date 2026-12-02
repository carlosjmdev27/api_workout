import { currentRequest } from './request-context.js';

type LogFields = Record<string, string | number | boolean | null | undefined>;

/** Message, code and stack of anything thrown (logs only, never sent to the client). */
function describe(error: unknown): LogFields {
  if (!(error instanceof Error)) return { error: String(error) };
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  return { error: error.message, errorName: error.name, errorCode: code, stack: error.stack };
}

/**
 * One JSON line per event on stderr, with the request context (requestId, method, path).
 * Callers pass only safe fields: never passwords, tokens, API keys or request bodies.
 */
export function logError(event: string, error: unknown, fields: LogFields = {}): void {
  const line = {
    level: 'error',
    time: new Date().toISOString(),
    event,
    ...currentRequest(),
    ...fields,
    ...describe(error),
  };
  console.error(JSON.stringify(line));
}
