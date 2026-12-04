import assert from 'node:assert/strict';
import BetterSqlite3 from 'better-sqlite3';
import { after, before, describe, test } from 'node:test';
import type { AdminCatalogExercise, AdminOverview, AdminUser, User } from '@gym/shared';
import { SqliteAdminRepository } from '../src/repositories/sqlite/sqlite-admin.repository.js';
import { seedExerciseCatalog } from '../src/repositories/sqlite/seed/seedExercises.js';
import { addExercise, createDay, createRoutine } from './helpers/fixtures.js';
import { createUser, login, PASSWORD, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let adminToken: string;
let userToken: string;

/** Same path ADMIN_EMAIL takes on startup, on the test database. */
async function promote(email: string): Promise<void> {
  const db = new BetterSqlite3(app.databasePath);
  try {
    assert.ok(await new SqliteAdminRepository(db).promoteByEmail(email));
  } finally {
    db.close();
  }
}

const idOf = async (username: string): Promise<string> => {
  const users = await app.call<AdminUser[]>('GET', '/admin/users', { token: adminToken });
  const found = users.json?.data?.find((user) => user.username === username);
  assert.ok(found);
  return found.id;
};

before(async () => {
  app = await startTestApp();
  adminToken = await createUser(app, 'root_admin');
  userToken = await createUser(app, 'plain_user');
  await promote('ROOT_ADMIN@example.com'); // Case-insensitive, like ADMIN_EMAIL.
});
after(() => app.close());

describe('admin role', () => {
  test('/auth/me exposes the role; a normal user gets 403 on every admin route', async () => {
    assert.equal((await app.call<User>('GET', '/auth/me', { token: adminToken })).json?.data?.role, 'admin');
    assert.equal((await app.call<User>('GET', '/auth/me', { token: userToken })).json?.data?.role, 'user');
    for (const [method, path] of [['GET', '/admin/overview'], ['GET', '/admin/users'], ['GET', '/admin/catalog']] as const) {
      const denied = await app.call(method, path, { token: userToken });
      assert.equal(denied.status, 403);
      assert.equal(denied.json?.error?.code, 'FORBIDDEN');
    }
    assert.equal((await app.call('GET', '/admin/overview')).status, 401);
  });

  test('overview and user list carry no secrets', async () => {
    const overview = await app.call<AdminOverview>('GET', '/admin/overview', { token: adminToken });
    assert.equal(overview.status, 200);
    assert.equal(overview.json?.data?.users.admins, 1);
    assert.equal(overview.json?.data?.email.provider, 'brevo'); // Test outbox stands in for Brevo.
    const users = await app.call<AdminUser[]>('GET', '/admin/users', { token: adminToken });
    assert.equal(users.status, 200);
    assert.doesNotMatch(users.text, /password|hash|token/i);
  });
});

describe('account status', () => {
  test('disabling closes the sessions and blocks the login; enabling lets the user in again', async () => {
    const id = await idOf('plain_user');
    const off = await app.call<AdminUser>('PATCH', `/admin/users/${id}/status`, { token: adminToken, body: { isActive: false } });
    assert.equal(off.json?.data?.isActive, false);
    const rejected = await app.call('GET', '/routines', { token: userToken });
    assert.equal(rejected.status, 401);
    assert.equal(rejected.json?.error?.code, 'ACCOUNT_DISABLED');
    const blocked = await app.call('POST', '/auth/login', { body: { identifier: 'plain_user', password: PASSWORD } });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.json?.error?.code, 'ACCOUNT_DISABLED');

    await app.call('PATCH', `/admin/users/${id}/status`, { token: adminToken, body: { isActive: true } });
    assert.equal((await app.call('GET', '/routines', { token: userToken })).json?.error?.code, 'TOKEN_REVOKED'); // Old token stays dead.
    userToken = await login(app, 'plain_user', PASSWORD);
  });

  test('revoking sessions; an admin cannot disable themselves; validation', async () => {
    const id = await idOf('plain_user');
    await app.call('PATCH', `/admin/users/${id}/status`, { token: adminToken, body: { revokeSessions: true } });
    assert.equal((await app.call('GET', '/routines', { token: userToken })).json?.error?.code, 'TOKEN_REVOKED');
    userToken = await login(app, 'plain_user', PASSWORD);

    const self = await app.call('PATCH', `/admin/users/${await idOf('root_admin')}/status`, { token: adminToken, body: { isActive: false } });
    assert.equal(self.json?.error?.code, 'CANNOT_CHANGE_SELF');
    const selfRevoke = await app.call('PATCH', `/admin/users/${await idOf('root_admin')}/status`, { token: adminToken, body: { revokeSessions: true } });
    assert.equal(selfRevoke.json?.error?.code, 'CANNOT_CHANGE_SELF');
    assert.equal((await app.call('PATCH', `/admin/users/${id}/status`, { token: adminToken, body: {} })).status, 400);
    assert.equal((await app.call('PATCH', `/admin/users/${id}/status`, { token: adminToken, body: { role: 'admin' } })).status, 400);
  });
});

describe('base catalog', () => {
  test('create, rename (linked routines follow) and delete only when unused', async () => {
    const created = await app.call<AdminCatalogExercise>('POST', '/admin/catalog', {
      token: adminToken,
      body: { name: 'Press Admin', muscleGroup: 'Pecho', equipment: 'Barra' },
    });
    assert.equal(created.status, 201);
    const exercise = created.json?.data;
    assert.ok(exercise && !exercise.isCustom && !exercise.inUse);
    const duplicate = await app.call('POST', '/admin/catalog', { token: adminToken, body: { name: 'press admin', muscleGroup: 'Pecho' } });
    assert.equal(duplicate.status, 409);

    const routine = await createRoutine(app, userToken, 'R');
    const day = await createDay(app, userToken, routine.id, 'D');
    const linked = await addExercise(app, userToken, day.id, {
      name: 'Press Admin',
      catalogExerciseId: exercise.id,
      sets: [{ setType: 'normal', targetRepMin: 8, targetRepMax: 10 }],
    });
    const renamed = await app.call<AdminCatalogExercise>('PUT', `/admin/catalog/${exercise.id}`, {
      token: adminToken,
      body: { name: 'Press Global', muscleGroup: 'Pecho', equipment: null },
    });
    assert.equal(renamed.json?.data?.inUse, true);
    const detail = await app.call<{ days: { exercises: { id: string; name: string }[] }[] }>('GET', `/routines/${routine.id}`, { token: userToken });
    assert.equal(detail.json?.data?.days[0]?.exercises.find((e) => e.id === linked.id)?.name, 'Press Global');

    assert.equal((await app.call('DELETE', `/admin/catalog/${exercise.id}`, { token: adminToken })).json?.error?.code, 'CATALOG_EXERCISE_IN_USE');
    await app.call('DELETE', `/exercises/${linked.id}`, { token: userToken });
    assert.equal((await app.call('DELETE', `/admin/catalog/${exercise.id}`, { token: adminToken })).status, 204);
  });

  test('a deleted base exercise is not seeded again on the next start', async () => {
    const list = await app.call<AdminCatalogExercise[]>('GET', '/admin/catalog', { token: adminToken });
    const unused = list.json?.data?.find((e) => !e.inUse);
    assert.ok(unused);
    assert.equal((await app.call('DELETE', `/admin/catalog/${unused.id}`, { token: adminToken })).status, 204);
    const db = new BetterSqlite3(app.databasePath);
    try {
      assert.equal(seedExerciseCatalog(db), 0);
    } finally {
      db.close();
    }
  });
});
