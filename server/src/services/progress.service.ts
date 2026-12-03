import {
  isBetterSet,
  type ExerciseLastMark,
  type ExerciseProgressDetail,
  type ExerciseSessionEntry,
  type PersonalRecord,
  type SessionRecord,
  type TrainedExercise,
  type WeeklyVolume,
} from '@gym/shared';
import { NotFoundError } from '../errors/app-error.js';
import type { CatalogRepository } from '../repositories/catalog.repository.js';
import type { ExerciseSetRecord, ProgressRepository, RecordCandidateSet } from '../repositories/progress.repository.js';
import type { AccessGuard } from './access.guard.js';
import { toWeeklyVolume, weekRange, type WeekBounds } from './weekly-volume.js';
import type { WorkoutDayService } from './workout-day.service.js';

/** One entry per session (input sorted by session), with its best set and volume. */
function toSessions(sets: ExerciseSetRecord[]): ExerciseSessionEntry[] {
  const bySession = new Map<string, ExerciseSessionEntry>();
  for (const set of sets) {
    const entry = bySession.get(set.sessionId);
    const volume = (set.weight ?? 0) * set.reps;
    if (!entry) {
      const { sessionId, completedAt, routineName, dayName } = set;
      bySession.set(sessionId, { sessionId, date: completedAt, routineName, dayName, bestWeight: set.weight, bestReps: set.reps, volume });
      continue;
    }
    entry.volume += volume;
    if (isBetterSet(set, { weight: entry.bestWeight, reps: entry.bestReps })) {
      entry.bestWeight = set.weight;
      entry.bestReps = set.reps;
    }
  }
  return [...bySession.values()];
}

/** Best set of all time; on a tie the earliest session keeps the record. */
function personalRecord(sessions: ExerciseSessionEntry[]): PersonalRecord | null {
  let record: PersonalRecord | null = null;
  for (const s of sessions) {
    const candidate = { weight: s.bestWeight, reps: s.bestReps };
    if (!record || isBetterSet(candidate, record)) record = { ...candidate, sessionId: s.sessionId, date: s.date };
  }
  return record;
}

/** Best set (more weight, then more reps); the first one found wins a tie. */
function best(sets: RecordCandidateSet[]): RecordCandidateSet | null {
  return sets.reduce<RecordCandidateSet | null>((top, set) => (!top || isBetterSet(set, top) ? set : top), null);
}

/** Global progression per catalog exercise, across every routine and day of the user. */
export class ProgressService {
  private readonly progress: ProgressRepository;
  private readonly catalog: CatalogRepository;
  private readonly days: WorkoutDayService;
  private readonly access: AccessGuard;

  constructor(progress: ProgressRepository, catalog: CatalogRepository, days: WorkoutDayService, access: AccessGuard) {
    this.progress = progress;
    this.catalog = catalog;
    this.days = days;
    this.access = access;
  }

  listTrained(userId: string): Promise<TrainedExercise[]> {
    return this.progress.listTrained(userId);
  }

  /** 404 if the exercise is not visible to the user; an untrained one answers an empty history. */
  async exerciseDetail(userId: string, catalogExerciseId: string): Promise<ExerciseProgressDetail> {
    const exercise = await this.catalog.findVisible(userId, catalogExerciseId);
    if (!exercise) throw new NotFoundError('CATALOG_EXERCISE_NOT_FOUND', 'Exercise not found');
    const sessions = toSessions(await this.progress.setsOf(userId, catalogExerciseId));
    return { exercise, personalRecord: personalRecord(sessions), sessionCount: sessions.length, sessions };
  }

  /**
   * Last mark of each exercise of the day (best set of the latest session where it was done,
   * in any routine), found by its catalog link or, without one, by its normalized name.
   */
  async lastMarks(userId: string, dayId: string): Promise<ExerciseLastMark[]> {
    const day = await this.days.getById(userId, dayId); // 404 if not the user's.
    const marks: ExerciseLastMark[] = [];
    for (const exercise of day.exercises) {
      const match = exercise.catalogExerciseId ? { catalogExerciseId: exercise.catalogExerciseId } : { name: exercise.name };
      const [entry] = toSessions(await this.progress.lastSessionSets(userId, match));
      if (!entry) continue;
      const { bestWeight: weight, bestReps: reps, date, routineName, dayName } = entry;
      marks.push({ dayExerciseId: exercise.id, weight, reps, date, routineName, dayName });
    }
    return marks;
  }

  /**
   * Personal records beaten in a session: catalog exercises whose best set there beats the best
   * of every earlier session (any routine). An exercise done for the first time is not a record.
   */
  async sessionRecords(userId: string, sessionId: string): Promise<SessionRecord[]> {
    await this.access.assertSession(userId, sessionId); // 404 if not the user's.
    const byExercise = new Map<string, RecordCandidateSet[]>();
    for (const set of await this.progress.recordCandidates(userId, sessionId)) {
      byExercise.set(set.catalogExerciseId, [...(byExercise.get(set.catalogExerciseId) ?? []), set]);
    }
    const records: SessionRecord[] = [];
    for (const [catalogExerciseId, sets] of byExercise) {
      const today = best(sets.filter((set) => set.sessionId === sessionId));
      const before = best(sets.filter((set) => set.sessionId !== sessionId));
      if (!today || !before || !isBetterSet(today, before)) continue;
      records.push({
        catalogExerciseId,
        exerciseName: today.exerciseName,
        weight: today.weight,
        reps: today.reps,
        previousWeight: before.weight,
        previousReps: before.reps,
      });
    }
    return records;
  }

  /** Effective sets and volume per muscle group: the week starting at `weekStart` vs. the one before. */
  async weeklyVolume(userId: string, bounds: WeekBounds): Promise<WeeklyVolume> {
    const range = weekRange(bounds, new Date());
    return toWeeklyVolume(range, await this.progress.weeklyVolume(userId, range));
  }
}
