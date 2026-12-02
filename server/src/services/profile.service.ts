import {
  LIMITS,
  type PersonalProfileUpdate,
  type PhysicalProfileUpdate,
  type User,
  type WeightLog,
  type WeightLogInput,
  type WeightLogUpdate,
} from '@gym/shared';
import { ConflictError, NotFoundError } from '../errors/app-error.js';
import type { UserRepository } from '../repositories/user.repository.js';
import type { WeightLogRepository, WeightLogWriteResult } from '../repositories/weight-log.repository.js';
import { sessionExpired } from './auth.service.js';

/** Answer of the weight-log writes: the entry + the user with the refreshed current weight. */
export interface WeightLogResult {
  log: WeightLog | null;
  user: User;
}

const notFound = (): NotFoundError => new NotFoundError('WEIGHT_LOG_NOT_FOUND', 'Weight log not found');

/** Personal / physical data and the body weight history of the logged-in user. */
export class ProfileService {
  private readonly users: UserRepository;
  private readonly weightLogs: WeightLogRepository;

  constructor(users: UserRepository, weightLogs: WeightLogRepository) {
    this.users = users;
    this.weightLogs = weightLogs;
  }

  /** Name, last name, country, birth date, sex (validated by personalProfileSchema). */
  async updatePersonal(userId: string, input: PersonalProfileUpdate): Promise<User> {
    const user = await this.users.updatePersonal(userId, input);
    if (!user) throw sessionExpired();
    return user;
  }

  /** Height (cm). */
  async updatePhysical(userId: string, input: PhysicalProfileUpdate): Promise<User> {
    const user = await this.users.updatePhysical(userId, input);
    if (!user) throw sessionExpired();
    return user;
  }

  listWeightLogs(userId: string): Promise<WeightLog[]> {
    return this.weightLogs.listByUser(userId, LIMITS.WEIGHT_LOGS_MAX);
  }

  /** New weigh-in on the given day. One per day: a taken day -> 409. */
  async addWeightLog(userId: string, input: WeightLogInput): Promise<WeightLogResult> {
    await this.current(userId); // A deleted account's token cannot write.
    const result = await this.weightLogs.create(userId, { weight: input.weight, recordedAt: input.recordedAt });
    return this.answer(userId, result);
  }

  /** Weight and/or day of an own entry; moving it onto a day that already has one -> 409. */
  async updateWeightLog(userId: string, logId: string, input: WeightLogUpdate): Promise<WeightLogResult> {
    return this.answer(userId, await this.weightLogs.update(userId, logId, input));
  }

  /** Only the owner's entries: another user's id answers 404 (never reveals it exists). */
  async deleteWeightLog(userId: string, logId: string): Promise<WeightLogResult> {
    if (!(await this.weightLogs.deleteOwned(userId, logId))) throw notFound();
    return { log: null, user: await this.current(userId) };
  }

  /** The saved entry + the user with the refreshed current weight. */
  private async answer(userId: string, result: WeightLogWriteResult): Promise<WeightLogResult> {
    if (result.status === 'missing') throw notFound();
    if (result.status === 'date-taken') {
      throw new ConflictError('WEIGHT_LOG_DATE_EXISTS', 'There is already a weigh-in for that date');
    }
    return { log: result.log, user: await this.current(userId) };
  }

  private async current(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw sessionExpired();
    return user;
  }
}
