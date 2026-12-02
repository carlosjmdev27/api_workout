import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { DayExercise, ExerciseLastMark, WeeklyVolume } from '@gym/shared';
import { addExercise, catalogExercise, createDay, createRoutine, logSession } from './helpers/fixtures.js';
import { createUser, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let token: string;
let pushDayId: string;
let benchA: DayExercise;
let rowA: DayExercise;
let freeA: DayExercise;
let benchB: DayExercise;
let freeB: DayExercise;
const set = [{ setType: 'normal' as const, targetRepMin: 6, targetRepMax: 8 }];

before(async () => {
  app = await startTestApp();
  token = await createUser(app, 'progress_user');
  const routine = await createRoutine(app, token, 'Rutina');
  const dayA = await createDay(app, token, routine.id, 'Torso A');
  const other = await createRoutine(app, token, 'Otra rutina');
  const dayB = await createDay(app, token, other.id, 'Empuje');
  pushDayId = dayB.id;
  const chest = await catalogExercise(app, token, 'Pecho');
  const back = await catalogExercise(app, token, 'Espalda');
  benchA = await addExercise(app, token, dayA.id, { name: chest.name, catalogExerciseId: chest.id, sets: set });
  rowA = await addExercise(app, token, dayA.id, { name: back.name, catalogExerciseId: back.id, sets: set });
  freeA = await addExercise(app, token, dayA.id, { name: 'Fondos  en Paralelas', sets: set });
  benchB = await addExercise(app, token, dayB.id, { name: chest.name, catalogExerciseId: chest.id, sets: set });
  freeB = await addExercise(app, token, dayB.id, { name: 'fondos en paralelas', sets: set });

  // 12 days ago: outside both weeks of the volume test.
  await logSession(app, token, dayA.id, 12, [{ exercise: benchA, weight: 120, reps: 1 }]);
  // 5 days ago (previous week): bench 2 × 100 kg, row 1 set.
  await logSession(app, token, dayA.id, 5, [
    { exercise: benchA, weight: 100, reps: 5 },
    { exercise: benchA, weight: 100, reps: 6 },
    { exercise: rowA, weight: 60, reps: 10 },
    { exercise: freeA, weight: null, reps: 12 },
  ]);
  // 1 day ago (current week): warm-up (ignored) + 3 effective sets of bench.
  await logSession(app, token, dayA.id, 1, [
    { exercise: benchA, weight: 40, reps: 10, setType: 'warmup' },
    { exercise: benchA, weight: 90, reps: 8 },
    { exercise: benchA, weight: 95, reps: 6 },
    { exercise: benchA, weight: 95, reps: 7 },
  ]);
});
after(() => app.close());

describe('weekly volume per muscle group', () => {
  test('effective sets and kg×reps of this week vs. the previous one', async () => {
    const weekStart = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const result = await app.call<WeeklyVolume>('GET', `/progress/weekly-volume?weekStart=${encodeURIComponent(weekStart)}`, { token });
    assert.equal(result.status, 200);
    const volume = result.json?.data;
    assert.equal(volume?.weekStart, weekStart);
    const byGroup = new Map(volume?.groups.map((g) => [g.muscleGroup, g]));

    assert.deepEqual(byGroup.get('Pecho'), {
      muscleGroup: 'Pecho',
      current: { sets: 3, volume: 90 * 8 + 95 * 6 + 95 * 7 },
      previous: { sets: 2, volume: 100 * 5 + 100 * 6 },
    });
    assert.deepEqual(byGroup.get('Espalda')?.current, { sets: 0, volume: 0 });
    assert.deepEqual(byGroup.get('Espalda')?.previous, { sets: 1, volume: 600 });
    // Free-text exercise without catalog link: counted under "no group", listed last.
    assert.deepEqual(volume?.groups.at(-1), { muscleGroup: null, current: { sets: 0, volume: 0 }, previous: { sets: 1, volume: 0 } });
  });

  test('without weekStart it uses the current UTC week; invalid values are rejected', async () => {
    assert.equal((await app.call('GET', '/progress/weekly-volume', { token })).status, 200);
    assert.equal((await app.call('GET', '/progress/weekly-volume?weekStart=lunes', { token })).status, 400);
    const a = encodeURIComponent(new Date().toISOString());
    const b = encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString());
    // weekEnd before weekStart, or bounds without weekStart: rejected.
    assert.equal((await app.call('GET', `/progress/weekly-volume?weekStart=${a}&weekEnd=${b}`, { token })).status, 400);
    assert.equal((await app.call('GET', `/progress/weekly-volume?weekEnd=${a}`, { token })).status, 400);
  });

  test('another user sees nothing of it', async () => {
    const other = await createUser(app, 'progress_other');
    const result = await app.call<WeeklyVolume>('GET', '/progress/weekly-volume', { token: other });
    assert.deepEqual(result.json?.data?.groups, []);
  });
});

describe('last mark for the active workout', () => {
  test('best set of the latest session, found from another routine by catalog link or by name', async () => {
    const result = await app.call<ExerciseLastMark[]>('GET', `/days/${pushDayId}/last-marks`, { token });
    assert.equal(result.status, 200);
    const marks = new Map(result.json?.data?.map((mark) => [mark.dayExerciseId, mark]));

    const bench = marks.get(benchB.id);
    assert.equal(bench?.weight, 95);
    assert.equal(bench?.reps, 7);
    assert.equal(bench?.routineName, 'Rutina');
    assert.equal(bench?.dayName, 'Torso A');

    // No catalog link: matched by normalized name ("Fondos  en Paralelas" = "fondos en paralelas").
    const dips = marks.get(freeB.id);
    assert.equal(dips?.weight, null);
    assert.equal(dips?.reps, 12);
  });

  test('a day of another user answers 404', async () => {
    const other = await createUser(app, 'marks_other');
    assert.equal((await app.call('GET', `/days/${pushDayId}/last-marks`, { token: other })).status, 404);
  });
});
