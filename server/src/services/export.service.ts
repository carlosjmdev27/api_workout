import type { ExportQuery, RoutineDetail } from '@gym/shared';
import type { CatalogRepository } from '../repositories/catalog.repository.js';
import type { ExportRepository, ExportSetRecord } from '../repositories/export.repository.js';
import type { RoutineRepository } from '../repositories/routine.repository.js';
import type { UserRepository } from '../repositories/user.repository.js';
import type { WeightLogRepository } from '../repositories/weight-log.repository.js';
import { sessionExpired } from './auth.service.js';
import { toCsv } from './csv.js';

/** A file ready to download. */
export interface ExportFile {
  filename: string;
  contentType: string;
  body: string;
}

export interface ExportDependencies {
  users: UserRepository;
  routines: RoutineRepository;
  weightLogs: WeightLogRepository;
  catalog: CatalogRepository;
  history: ExportRepository;
}

/** Every weigh-in (one per day): far above any real history. */
const ALL_WEIGHT_LOGS = 100_000;

const today = (): string => new Date().toISOString().slice(0, 10);

function setsBySession(sets: readonly ExportSetRecord[]): Map<string, object[]> {
  const grouped = new Map<string, object[]>();
  for (const set of sets) {
    const { exerciseName, exercisePosition, setNumber, setType, weight, reps, exerciseNote } = set;
    const list = grouped.get(set.sessionId) ?? [];
    list.push({ exerciseName, exercisePosition, setNumber, setType, weightKg: weight, reps, exerciseNote });
    grouped.set(set.sessionId, list);
  }
  return grouped;
}

/**
 * Backup of the logged-in user's data. Built only from the public shapes (User, routines,
 * sessions, weigh-ins, own exercises): password hash, tokens and other users never appear.
 */
export class ExportService {
  private readonly deps: ExportDependencies;

  constructor(deps: ExportDependencies) {
    this.deps = deps;
  }

  async export(userId: string, query: ExportQuery): Promise<ExportFile> {
    if (query.format === 'json') return this.json(userId);
    return query.data === 'weight' ? this.weightCsv(userId) : this.setsCsv(userId);
  }

  private async json(userId: string): Promise<ExportFile> {
    const { users, routines, weightLogs, catalog, history } = this.deps;
    const user = await users.findById(userId);
    if (!user) throw sessionExpired();
    const summaries = await routines.findAll(userId);
    const trees = await Promise.all(summaries.map((routine) => routines.findById(routine.id)));
    const sets = setsBySession(await history.sets(userId));
    const sessions = (await history.sessions(userId)).map((session) => ({ ...session, sets: sets.get(session.id) ?? [] }));
    const data = {
      app: 'AuraWorkout',
      version: 1,
      exportedAt: new Date().toISOString(),
      weightUnit: 'kg',
      user,
      customExercises: await catalog.listCustom(userId),
      routines: trees.filter((tree): tree is RoutineDetail => tree !== null),
      sessions,
      weightLogs: await weightLogs.listByUser(userId, ALL_WEIGHT_LOGS),
    };
    return { filename: `auraworkout-${today()}.json`, contentType: 'application/json; charset=utf-8', body: JSON.stringify(data, null, 2) };
  }

  private async setsCsv(userId: string): Promise<ExportFile> {
    const rows = (await this.deps.history.sets(userId)).map((set) => [
      set.completedAt, set.routineName, set.dayName, set.exerciseName, set.setNumber, set.setType, set.weight, set.reps, set.exerciseNote,
    ]);
    const header = ['fecha', 'rutina', 'tabla', 'ejercicio', 'serie', 'tipo', 'peso_kg', 'repeticiones', 'nota_ejercicio'];
    return { filename: `auraworkout-series-${today()}.csv`, contentType: 'text/csv; charset=utf-8', body: toCsv(header, rows) };
  }

  private async weightCsv(userId: string): Promise<ExportFile> {
    const logs = await this.deps.weightLogs.listByUser(userId, ALL_WEIGHT_LOGS);
    const rows = [...logs].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).map((log) => [log.recordedAt, log.weight]);
    return { filename: `auraworkout-peso-${today()}.csv`, contentType: 'text/csv; charset=utf-8', body: toCsv(['fecha', 'peso_kg'], rows) };
  }
}
