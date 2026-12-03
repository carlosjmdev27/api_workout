import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addExercise, createDay, createRoutine, logSession } from './helpers/fixtures.js';
import { createUser, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let token: string;

before(async () => {
  app = await startTestApp();
  token = await createUser(app, 'export_user');
  const routine = await createRoutine(app, token, 'Rutina exportable');
  const day = await createDay(app, token, routine.id, 'Día 1');
  // A name that a spreadsheet would run as a formula.
  const exercise = await addExercise(app, token, day.id, {
    name: '=HYPERLINK("http://evil")',
    sets: [{ setType: 'normal', targetRepMin: 5, targetRepMax: 5 }],
  });
  await logSession(app, token, day.id, 1, [{ exercise, weight: 50.5, reps: 5 }]);
  await app.call('POST', '/profile/weight-logs', { token, body: { weight: 77.3, recordedAt: new Date().toISOString().slice(0, 10) } });

  // Another account with its own data, which must never appear in the export.
  const other = await createUser(app, 'export_other');
  await createRoutine(app, other, 'Rutina ajena');
});
after(() => app.close());

test('JSON: full backup of the user, as a download, without secrets', async () => {
  const result = await app.call('GET', '/profile/export?format=json', { token });
  assert.equal(result.status, 200);
  assert.match(result.headers.get('content-disposition') ?? '', /^attachment; filename="auraworkout-\d{4}-\d{2}-\d{2}\.json"$/);
  assert.equal(result.headers.get('cache-control'), 'no-store');

  const backup = JSON.parse(result.text) as {
    user: { username: string };
    routines: { name: string; days: unknown[] }[];
    sessions: { sets: { weightKg: number; reps: number }[] }[];
    weightLogs: { weight: number }[];
  };
  assert.equal(backup.user.username, 'export_user');
  assert.deepEqual(backup.routines.map((r) => r.name), ['Rutina exportable']);
  assert.equal(backup.sessions[0]?.sets[0]?.weightKg, 50.5);
  assert.equal(backup.weightLogs[0]?.weight, 77.3);

  for (const secret of ['password', 'hash', 'token', 'Rutina ajena', 'export_other']) {
    assert.ok(!result.text.toLowerCase().includes(secret.toLowerCase()), `export contains "${secret}"`);
  }
});

test('CSV of sets: header, values and formula injection neutralised', async () => {
  const result = await app.call('GET', '/profile/export?format=csv', { token });
  assert.equal(result.status, 200);
  assert.match(result.headers.get('content-type') ?? '', /^text\/csv/);
  const [header, row, ...rest] = result.text.replace(String.fromCharCode(0xfeff), '').trimEnd().split('\r\n');
  assert.equal(header, 'fecha,rutina,tabla,ejercicio,serie,tipo,peso_kg,repeticiones,nota_ejercicio');
  assert.equal(rest.length, 0);
  assert.match(row ?? '', /,Rutina exportable,Día 1,"'=HYPERLINK\(""http:\/\/evil""\)",1,normal,50\.5,5,$/);
});

test('CSV of weigh-ins', async () => {
  const result = await app.call('GET', '/profile/export?format=csv&data=weight', { token });
  const lines = result.text.replace(String.fromCharCode(0xfeff), '').trimEnd().split('\r\n');
  assert.equal(lines[0], 'fecha,peso_kg');
  assert.match(lines[1] ?? '', /^\d{4}-\d{2}-\d{2},77\.3$/);
});

test('invalid format and missing session are rejected', async () => {
  assert.equal((await app.call('GET', '/profile/export?format=xml', { token })).status, 400);
  assert.equal((await app.call('GET', '/profile/export?format=json')).status, 401);
});
