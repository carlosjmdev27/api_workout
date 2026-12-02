import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { LIMITS, type RoutineDetail, type WorkoutDay } from '@gym/shared';
import { addExercise, catalogExercise, createDay, createRoutine, logSession } from './helpers/fixtures.js';
import { createUser, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let token: string;
let routine: RoutineDetail;
let torsoA: WorkoutDay;

before(async () => {
  app = await startTestApp();
  token = await createUser(app, 'dup_user');
  routine = await createRoutine(app, token, 'Torso / Pierna');
  torsoA = await createDay(app, token, routine.id, 'Torso A');
  await createDay(app, token, routine.id, 'Pierna A');
  const bench = await catalogExercise(app, token, 'Pecho');
  const exercise = await addExercise(app, token, torsoA.id, {
    name: bench.name,
    catalogExerciseId: bench.id,
    notes: 'Codos a 45º',
    sets: [
      { setType: 'warmup', targetRepMin: 10, targetRepMax: 12, targetWeight: 40 },
      { setType: 'topset', targetRepMin: 4, targetRepMax: 6, targetWeight: 100 },
      { setType: 'backoff', targetRepMin: 8, targetRepMax: 10, targetWeight: 85 },
    ],
  });
  await logSession(app, token, torsoA.id, 1, [{ exercise, weight: 100, reps: 5 }]);
});
after(() => app.close());

const shape = (day: WorkoutDay): unknown =>
  day.exercises.map((e) => ({
    name: e.name,
    notes: e.notes,
    catalogExerciseId: e.catalogExerciseId,
    sets: e.sets.map((s) => [s.setType, s.targetRepMin, s.targetRepMax, s.targetWeight]),
  }));

describe('duplicate routine', () => {
  test('copies days, exercises and planned sets under new ids, without history', async () => {
    const result = await app.call<RoutineDetail>('POST', `/routines/${routine.id}/duplicate`, { token });
    assert.equal(result.status, 201);
    const copy = result.json?.data;
    assert.ok(copy);
    assert.equal(copy.name, 'Torso / Pierna (Copia)');
    assert.equal(copy.description, 'Descripción');
    assert.notEqual(copy.id, routine.id);
    assert.deepEqual(copy.days.map((d) => d.name), ['Torso A', 'Pierna A']);

    const original = (await app.call<RoutineDetail>('GET', `/routines/${routine.id}`, { token })).json?.data;
    const [copiedDay] = copy.days;
    const [originalDay] = original?.days ?? [];
    assert.ok(copiedDay && originalDay);
    assert.deepEqual(shape(copiedDay), shape(originalDay));
    assert.notEqual(copiedDay.exercises[0]?.id, originalDay.exercises[0]?.id);

    const history = await app.call<unknown[]>('GET', `/days/${copiedDay.id}/history`, { token });
    assert.deepEqual(history.json?.data, []);
  });

  test('a long name is cut to fit the limit', async () => {
    const long = await createRoutine(app, token, 'R'.repeat(LIMITS.NAME_MAX));
    const copy = (await app.call<RoutineDetail>('POST', `/routines/${long.id}/duplicate`, { token })).json?.data;
    assert.equal(copy?.name.length, LIMITS.NAME_MAX);
    assert.ok(copy?.name.endsWith(' (Copia)'));
  });

  test("another user's routine answers 404", async () => {
    const other = await createUser(app, 'dup_other');
    assert.equal((await app.call('POST', `/routines/${routine.id}/duplicate`, { token: other })).status, 404);
  });
});

describe('duplicate day', () => {
  test('appends a copy of the day at the end of the same routine', async () => {
    const result = await app.call<WorkoutDay>('POST', `/routines/${routine.id}/days/${torsoA.id}/duplicate`, { token });
    assert.equal(result.status, 201);
    const copy = result.json?.data;
    assert.equal(copy?.name, 'Torso A (Copia)');
    assert.equal(copy?.order, 3);
    const original = (await app.call<WorkoutDay>('GET', `/days/${torsoA.id}`, { token })).json?.data;
    assert.ok(copy && original);
    assert.deepEqual(shape(copy), shape(original));
  });

  test('a day of another routine answers 404', async () => {
    const otherRoutine = await createRoutine(app, token, 'Otra');
    const result = await app.call('POST', `/routines/${otherRoutine.id}/days/${torsoA.id}/duplicate`, { token });
    assert.equal(result.status, 404);
  });

  test('respects the days-per-routine limit', async () => {
    const full = await createRoutine(app, token, 'Llena');
    const first = await createDay(app, token, full.id, 'Día 1');
    for (let i = 2; i <= LIMITS.DAYS_PER_ROUTINE_MAX; i++) await createDay(app, token, full.id, `Día ${i}`);
    const result = await app.call('POST', `/routines/${full.id}/days/${first.id}/duplicate`, { token });
    assert.equal(result.status, 422);
    assert.equal(result.json?.error?.code, 'DAY_LIMIT_REACHED');
  });
});
