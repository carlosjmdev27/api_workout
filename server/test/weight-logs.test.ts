import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { WeightLog } from '@gym/shared';
import { createUser, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let token: string;
before(async () => {
  app = await startTestApp();
  token = await createUser(app, 'weigh_user');
});
after(() => app.close());

const day = (daysAgo: number): string => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

interface WeightResult {
  log: WeightLog;
  user: { bodyWeight: number | null };
}

test('one weigh-in per day, editable, and the current weight follows the newest one', async () => {
  const first = await app.call<WeightResult>('POST', '/profile/weight-logs', { token, body: { weight: 80, recordedAt: day(2) } });
  assert.equal(first.status, 201);
  const firstId = first.json?.data?.log.id ?? '';

  const sameDay = await app.call('POST', '/profile/weight-logs', { token, body: { weight: 81, recordedAt: day(2) } });
  assert.equal(sameDay.status, 409);
  assert.equal(sameDay.json?.error?.code, 'WEIGHT_LOG_DATE_EXISTS');

  const newest = await app.call<WeightResult>('POST', '/profile/weight-logs', { token, body: { weight: 82, recordedAt: day(0) } });
  assert.equal(newest.json?.data?.user.bodyWeight, 82);

  const edited = await app.call<WeightResult>('PUT', `/profile/weight-logs/${newest.json?.data?.log.id}`, { token, body: { weight: 82.4 } });
  assert.equal(edited.status, 200);
  assert.equal(edited.json?.data?.user.bodyWeight, 82.4);

  const clash = await app.call('PUT', `/profile/weight-logs/${firstId}`, { token, body: { recordedAt: day(0) } });
  assert.equal(clash.status, 409);

  // Editing the older one keeps the newest as the current weight.
  const older = await app.call<WeightResult>('PUT', `/profile/weight-logs/${firstId}`, { token, body: { weight: 79.5 } });
  assert.equal(older.json?.data?.user.bodyWeight, 82.4);
});

test('invalid weigh-ins are rejected', async () => {
  for (const body of [{ weight: 0, recordedAt: day(5) }, { weight: 80, recordedAt: day(-2) }, { weight: 80 }, { weight: 80, recordedAt: day(6), unit: 'lb' }]) {
    const result = await app.call('POST', '/profile/weight-logs', { token, body });
    assert.equal(result.status, 400, JSON.stringify(body));
  }
});

test("another user's weigh-in cannot be edited", async () => {
  const mine = await app.call<WeightResult>('POST', '/profile/weight-logs', { token, body: { weight: 70, recordedAt: day(9) } });
  const intruder = await createUser(app, 'weigh_intruder');
  const result = await app.call('PUT', `/profile/weight-logs/${mine.json?.data?.log.id}`, { token: intruder, body: { weight: 60 } });
  assert.equal(result.status, 404);
});
