import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import express from 'express';
import { requestContext } from '../src/logging/request-context.js';
import { errorHandler } from '../src/middlewares/error.middleware.js';
import { startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

test('every response carries an X-Request-Id; a safe incoming one is reused', async () => {
  const health = await app.call('GET', '/health');
  assert.match(health.headers.get('x-request-id') ?? '', /^[0-9a-f-]{36}$/);

  const reused = await fetch(`${app.baseUrl}/health`, { headers: { 'X-Request-Id': 'proxy-id-12345' } });
  assert.equal(reused.headers.get('x-request-id'), 'proxy-id-12345');
  const unsafe = await fetch(`${app.baseUrl}/health`, { headers: { 'X-Request-Id': 'bad id <script>' } });
  assert.notEqual(unsafe.headers.get('x-request-id'), 'bad id <script>');
});

test('an unexpected error logs one JSON line with context and no secrets, and answers its requestId', async (t) => {
  const lines: string[] = [];
  t.mock.method(console, 'error', (line: unknown) => lines.push(String(line)));

  const probe = express();
  probe.use(requestContext());
  probe.get('/boom', () => {
    throw new Error('database exploded');
  });
  probe.use(errorHandler(true));
  const server = probe.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/boom?token=secret-value`);
    const body = (await response.json()) as { error: { code: string; requestId: string; stack?: string } };

    assert.equal(response.status, 500);
    assert.equal(body.error.code, 'INTERNAL_ERROR');
    assert.equal(body.error.stack, undefined); // Production: no stack in the response.
    assert.equal(body.error.requestId, response.headers.get('x-request-id'));

    assert.equal(lines.length, 1);
    const log = JSON.parse(lines[0] ?? '{}') as Record<string, unknown>;
    assert.equal(log.level, 'error');
    assert.equal(log.requestId, body.error.requestId);
    assert.equal(log.method, 'GET');
    assert.equal(log.path, '/boom');
    assert.equal(log.status, 500);
    assert.equal(log.error, 'database exploded');
    assert.ok(!lines[0]?.includes('secret-value'), 'the query string must not be logged');
  } finally {
    server.close();
  }
});
