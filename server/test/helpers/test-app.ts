import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from '../../src/config/env.schema.js';
import { buildContainer } from '../../src/container.js';
import type { EmailMessage, EmailSender } from '../../src/services/email.service.js';

/** Keeps every email in memory: nothing ever leaves the machine. */
class OutboxSender implements EmailSender {
  readonly messages: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.messages.push(message);
  }
}

export interface ApiResult<T = unknown> {
  status: number;
  headers: Headers;
  /** Parsed JSON body (null if none / not JSON). */
  json: { success?: boolean; data?: T; error?: { code: string; message: string; requestId?: string } } | null;
  text: string;
}

export interface TestApp {
  baseUrl: string;
  /** The throw-away SQLite file (to set up state the API cannot, e.g. an admin role). */
  databasePath: string;
  outbox: EmailMessage[];
  call: <T = unknown>(method: string, path: string, options?: { token?: string | null; body?: unknown }) => Promise<ApiResult<T>>;
  close: () => Promise<void>;
}

/**
 * Full API (real routes, services and SQLite) on a random port with a throw-away database
 * in the OS temp folder. Its configuration is built here, so server/.env (real database,
 * Brevo key) is never read; emails go to `outbox` and the MX check always passes.
 */
export async function startTestApp(): Promise<TestApp> {
  const dir = mkdtempSync(join(tmpdir(), 'auraworkout-test-'));
  const databasePath = join(dir, 'test.sqlite');
  const parsed = parseEnv({
    NODE_ENV: 'test',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-the-schema-0123456789',
    DATABASE_PATH: databasePath,
    APP_URL: 'http://localhost:9',
    REQUIRE_EMAIL_VERIFICATION: 'true',
  });
  if (!parsed.success) throw parsed.error;

  const outbox = new OutboxSender();
  const container = buildContainer(parsed.data, { emailSender: outbox, emailDomains: { check: async () => 'ok' } });
  const server = container.app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const call = async <T,>(method: string, path: string, options: { token?: string | null; body?: unknown } = {}): Promise<ApiResult<T>> => {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const init: RequestInit = { method, headers, redirect: 'manual' };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    const response = await fetch(`${baseUrl}${path}`, init);
    const text = await response.text();
    let json: ApiResult<T>['json'] = null;
    try {
      json = text ? (JSON.parse(text) as ApiResult<T>['json']) : null;
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, json, text };
  };

  const close = async (): Promise<void> => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    container.close();
    rmSync(dir, { recursive: true, force: true });
  };

  return { baseUrl, databasePath, outbox: outbox.messages, call, close };
}

/** The one-time token inside the last email sent to `email`. */
export function tokenFromLastEmail(app: TestApp, email: string): string {
  const message = app.outbox.filter((m) => m.to === email).at(-1);
  const token = message?.text.match(/token=([0-9a-f]{64})/)?.[1];
  if (!token) throw new Error(`No token emailed to ${email}`);
  return token;
}

export const PASSWORD = 'password123';

/** Registers, confirms the email through the emailed link and logs in. Returns the session token. */
export async function createUser(app: TestApp, username: string): Promise<string> {
  const email = `${username}@example.com`;
  const register = await app.call('POST', '/auth/register', { body: { name: username, username, email, password: PASSWORD } });
  if (register.status !== 201) throw new Error(`register ${register.status}: ${register.text}`);
  const verify = await app.call('GET', `/auth/verify-email?token=${tokenFromLastEmail(app, email)}`);
  if (verify.status !== 303) throw new Error(`verify ${verify.status}`);
  return login(app, username, PASSWORD);
}

export async function login(app: TestApp, identifier: string, password: string): Promise<string> {
  const result = await app.call<{ token: string }>('POST', '/auth/login', { body: { identifier, password } });
  const token = result.json?.data?.token;
  if (!token) throw new Error(`login ${result.status}: ${result.text}`);
  return token;
}
