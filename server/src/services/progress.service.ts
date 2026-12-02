import { isBetterSet, type ExerciseProgressDetail, type ExerciseSessionEntry, type PersonalRecord, type TrainedExercise } from '@gym/shared';
import { NotFoundError } from '../errors/app-error.js';
import type { CatalogRepository } from '../repositories/catalog.repository.js';
import type { ExerciseSetRecord, ProgressRepository } from '../repositories/progress.repository.js';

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

/** Global progression per catalog exercise, across every routine and day of the user. */
export class ProgressService {
  private readonly progress: ProgressRepository;
  private readonly catalog: CatalogRepository;

  constructor(progress: ProgressRepository, catalog: CatalogRepository) {
    this.progress = progress;
    this.catalog = catalog;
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
}
