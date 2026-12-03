import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { LIMITS, type DayExercise, type SessionRecord, type WorkoutSession, type WorkoutSessionDetail } from '@gym/shared';
import { addExercise, catalogExercise, createDay, createRoutine, logSession } from './helpers/fixtures.js';
import { createUser, startTestApp, type TestApp } from './helpers/test-app.js';

let app: TestApp;
let token: string;
let dayId: string;
let bench: DayExercise;
let row: DayExercise;
let benchOther: DayExercise;
const set = [{ setType: 'normal' as const, targetRepMin: 6, targetRepMax: 8 }];

const sessionBody = (sets: { exercise: DayExercise; weight: number; reps: number }[], exerciseNotes?: { dayExerciseId: string; notes: string }[]) => {
  const end = Date.now() - 60_000;
  const counters = new Map<string, number>();
  const numberOf = (id: string): number => {
    counters.set(id, (counters.get(id) ?? 0) + 1);
    return counters.get(id) ?? 1;
  };
  return {
    workoutDayId: dayId,
    startedAt: new Date(end - 3_600_000).toISOString(),
    completedAt: new Date(end).toISOString(),
    sets: sets.map((s) => ({ dayExerciseId: s.exercise.id, setNumber: numberOf(s.exercise.id), setType: 'normal', actualWeight: s.weight, actualReps: s.reps })),
    ...(exerciseNotes ? { exerciseNotes } : {}),
  };
};

before(async () => {
  app = await startTestApp();
  token = await createUser(app, 'quick_user');
  const routine = await createRoutine(app, token, 'Rutina');
  const day = await createDay(app, token, routine.id, 'Torso');
  dayId = day.id;
  const other = await createRoutine(app, token, 'Otra');
  const otherDay = await createDay(app, token, other.id, 'Empuje');
  const chest = await catalogExercise(app, token, 'Pecho');
  const back = await catalogExercise(app, token, 'Espalda');
  bench = await addExercise(app, token, day.id, { name: chest.name, catalogExerciseId: chest.id, sets: set });
  row = await addExercise(app, token, day.id, { name: back.name, catalogExerciseId: back.id, sets: set });
  benchOther = await addExercise(app, token, otherDay.id, { name: chest.name, catalogExerciseId: chest.id, sets: set });
  // Earlier best of the bench comes from ANOTHER routine: 100 × 5.
  await logSession(app, token, otherDay.id, 3, [{ exercise: benchOther, weight: 100, reps: 5 }]);
});
after(() => app.close());

describe('exercise notes of a session', () => {
  test('are saved trimmed and returned in the session and in the day history', async () => {
    const body = sessionBody([{ exercise: bench, weight: 80, reps: 8 }], [{ dayExerciseId: bench.id, notes: '  Hombro algo cargado  ' }]);
    const created = await app.call<WorkoutSession>('POST', '/sessions', { token, body });
    assert.equal(created.status, 201);
    const note = { dayExerciseId: bench.id, exerciseName: bench.name, exerciseOrder: bench.order, notes: 'Hombro algo cargado' };
    assert.deepEqual(created.json?.data?.exerciseNotes, [note]);

    const detail = await app.call<WorkoutSessionDetail>('GET', `/sessions/${created.json?.data?.id ?? ''}`, { token });
    assert.deepEqual(detail.json?.data?.exerciseNotes, [note]);
    const history = await app.call<WorkoutSession[]>('GET', `/days/${dayId}/history`, { token });
    assert.deepEqual(history.json?.data?.[0]?.exerciseNotes, [note]);
  });

  test('a note for an exercise without sets in the session is rejected', async () => {
    const body = sessionBody([{ exercise: bench, weight: 80, reps: 8 }], [{ dayExerciseId: row.id, notes: 'Sin series' }]);
    const result = await app.call('POST', '/sessions', { token, body });
    assert.equal(result.status, 422);
    assert.equal(result.json?.error?.code, 'INVALID_SESSION_EXERCISE_NOTE');
  });

  test('notes longer than the limit are a validation error', async () => {
    const body = sessionBody([{ exercise: bench, weight: 80, reps: 8 }], [{ dayExerciseId: bench.id, notes: 'x'.repeat(LIMITS.EXERCISE_NOTE_MAX + 1) }]);
    const result = await app.call('POST', '/sessions', { token, body });
    assert.equal(result.status, 400);
  });
});

describe('body size limits', () => {
  test('POST /sessions accepts a body over 10 KB (up to 24 KB)', async () => {
    // 12 exercises × 5 sets = 60 sets, each exercise with a full-length note.
    const extra = [];
    for (let i = 1; i <= 10; i += 1) extra.push(await addExercise(app, token, dayId, { name: `Extra ${i}`, sets: set }));
    const exercises = [bench, row, ...extra];
    const body = sessionBody(
      exercises.flatMap((exercise) => Array.from({ length: LIMITS.SESSION_SETS_MAX / exercises.length }, () => ({ exercise, weight: 82.5, reps: 8 }))),
      exercises.map((exercise) => ({ dayExerciseId: exercise.id, notes: 'ñ'.repeat(LIMITS.EXERCISE_NOTE_MAX) })),
    );
    const padded = { ...body, notes: 'á'.repeat(LIMITS.NOTES_MAX) };
    assert.ok(Buffer.byteLength(JSON.stringify(padded)) > 10_240);
    const result = await app.call('POST', '/sessions', { token, body: padded });
    assert.equal(result.status, 201, result.text);
  });

  test('every other route keeps the 10 KB limit', async () => {
    const result = await app.call('POST', '/routines', { token, body: { name: 'Grande', description: 'x'.repeat(11_000) } });
    assert.equal(result.status, 413);
  });
});

describe('personal records of a session', () => {
  test('only exercises whose best set beats every earlier session (any routine)', async () => {
    // Bench 102.5 × 3 beats 100 × 5 (other routine). Row is done before, then not beaten.
    await logSession(app, token, dayId, 2, [{ exercise: row, weight: 70, reps: 8 }]);
    const body = sessionBody([
      { exercise: bench, weight: 102.5, reps: 3 },
      { exercise: row, weight: 70, reps: 8 },
    ]);
    const created = await app.call<WorkoutSession>('POST', '/sessions', { token, body });
    const records = await app.call<SessionRecord[]>('GET', `/sessions/${created.json?.data?.id ?? ''}/records`, { token });
    assert.equal(records.status, 200);
    assert.deepEqual(records.json?.data, [{
      catalogExerciseId: bench.catalogExerciseId,
      exerciseName: bench.name,
      weight: 102.5,
      reps: 3,
      previousWeight: 100,
      previousReps: 5,
    }]);
  });

  test("another user's session is not found", async () => {
    const otherToken = await createUser(app, 'quick_other');
    const history = await app.call<WorkoutSession[]>('GET', `/days/${dayId}/history`, { token });
    const result = await app.call('GET', `/sessions/${history.json?.data?.[0]?.id ?? ''}/records`, { token: otherToken });
    assert.equal(result.status, 404);
  });
});
