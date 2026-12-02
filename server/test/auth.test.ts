import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createUser, login, PASSWORD, startTestApp, tokenFromLastEmail, type TestApp } from './helpers/test-app.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

describe('auth and session revocation (token_version)', () => {
  test('an unverified account cannot log in; the emailed link verifies it', async () => {
    const body = { name: 'Ana', username: 'ana_pending', email: 'ana_pending@example.com', password: PASSWORD };
    assert.equal((await app.call('POST', '/auth/register', { body })).status, 201);
    const early = await app.call('POST', '/auth/login', { body: { identifier: 'ana_pending', password: PASSWORD } });
    assert.equal(early.status, 403);
    await app.call('GET', `/auth/verify-email?token=${tokenFromLastEmail(app, body.email)}`);
    assert.ok(await login(app, 'ana_pending', PASSWORD));
  });

  test('protected routes require a token', async () => {
    assert.equal((await app.call('GET', '/routines')).status, 401);
    assert.equal((await app.call('GET', '/routines', { token: 'not-a-jwt' })).status, 401);
  });

  test('changing the password closes the other sessions and keeps this one', async () => {
    const oldToken = await createUser(app, 'bob_revoke');
    const otherDevice = await login(app, 'bob_revoke', PASSWORD);
    const change = await app.call<{ token: string }>('PUT', '/auth/password', {
      token: oldToken,
      body: { currentPassword: PASSWORD, newPassword: 'newpassword456' },
    });
    assert.equal(change.status, 200);
    const newToken = change.json?.data?.token;
    assert.ok(newToken);

    const revoked = await app.call('GET', '/auth/me', { token: otherDevice });
    assert.equal(revoked.status, 401);
    assert.equal(revoked.json?.error?.code, 'TOKEN_REVOKED');
    assert.equal((await app.call('GET', '/auth/me', { token: oldToken })).status, 401);
    assert.equal((await app.call('GET', '/auth/me', { token: newToken })).status, 200);
  });
});

describe('forgot / reset password', () => {
  test('the emailed link sets a new password once and revokes every session', async () => {
    const session = await createUser(app, 'carla_reset');
    const email = 'carla_reset@example.com';
    const forgot = await app.call('POST', '/auth/forgot-password', { body: { email } });
    assert.equal(forgot.status, 202);
    // The email is sent after answering: wait until it reaches the outbox.
    for (let i = 0; i < 50 && !app.outbox.some((m) => m.to === email && m.text.includes('reset-password')); i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const token = tokenFromLastEmail(app, email);

    const reset = await app.call('POST', '/auth/reset-password', { body: { token, newPassword: 'brandnew789' } });
    assert.equal(reset.status, 204);
    assert.equal((await app.call('GET', '/auth/me', { token: session })).json?.error?.code, 'TOKEN_REVOKED');
    assert.ok(await login(app, 'carla_reset', 'brandnew789'));

    const reused = await app.call('POST', '/auth/reset-password', { body: { token, newPassword: 'another0000' } });
    assert.equal(reused.status, 400);
    assert.equal(reused.json?.error?.code, 'INVALID_OR_EXPIRED_RESET_TOKEN');
  });

  test('an unknown email gets the same answer and no email', async () => {
    const before = app.outbox.length;
    const forgot = await app.call('POST', '/auth/forgot-password', { body: { email: 'nobody@example.com' } });
    assert.equal(forgot.status, 202);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(app.outbox.length, before);
  });

  test('a malformed token is rejected by validation', async () => {
    const reset = await app.call('POST', '/auth/reset-password', { body: { token: 'abc', newPassword: 'whatever123' } });
    assert.equal(reset.status, 400);
  });
});
