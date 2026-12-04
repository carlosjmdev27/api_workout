import { normalizeSearch, type AdminCatalogExercise, type AdminOverview, type AdminUser, type CatalogExerciseInput, type UserStatusUpdate } from '@gym/shared';
import { BusinessRuleError, ConflictError, NotFoundError } from '../errors/app-error.js';
import type { AdminRepository } from '../repositories/admin.repository.js';
import type { BaseCatalogRepository, BaseWriteResult } from '../repositories/base-catalog.repository.js';

/** Email configuration shown in the overview (never the key itself). */
export type AdminEmailStatus = AdminOverview['email'];

const userNotFound = (): NotFoundError => new NotFoundError('USER_NOT_FOUND', 'User not found');
const exerciseNotFound = (): NotFoundError => new NotFoundError('CATALOG_EXERCISE_NOT_FOUND', 'Base exercise not found');

/** Administration panel: figures, accounts and the base exercise catalog. Only reachable by admins. */
export class AdminService {
  private readonly admins: AdminRepository;
  private readonly baseCatalog: BaseCatalogRepository;
  private readonly email: AdminEmailStatus;

  constructor(admins: AdminRepository, baseCatalog: BaseCatalogRepository, email: AdminEmailStatus) {
    this.admins = admins;
    this.baseCatalog = baseCatalog;
    this.email = email;
  }

  async overview(): Promise<AdminOverview> {
    return { ...(await this.admins.counts()), email: this.email };
  }

  listUsers(): Promise<AdminUser[]> {
    return this.admins.listUsers();
  }

  /**
   * An admin cannot disable their own account nor close their own sessions here (it would lock
   * them out; the Security page handles their own account). Since the caller stays an active
   * admin, the panel can never be left without one.
   */
  async updateStatus(adminId: string, userId: string, input: UserStatusUpdate): Promise<AdminUser> {
    if (userId === adminId && (input.isActive === false || input.revokeSessions === true)) {
      throw new BusinessRuleError('CANNOT_CHANGE_SELF', 'You cannot disable your own account nor close your own sessions here');
    }
    const updated = await this.admins.updateStatus(userId, { isActive: input.isActive, revokeSessions: input.revokeSessions === true });
    if (!updated) throw userNotFound();
    return updated;
  }

  listBaseExercises(): Promise<AdminCatalogExercise[]> {
    return this.baseCatalog.list();
  }

  async createBaseExercise(input: CatalogExerciseInput): Promise<AdminCatalogExercise> {
    return this.unwrap(await this.baseCatalog.create(input, normalizeSearch(input.name)), input.name);
  }

  async updateBaseExercise(id: string, input: CatalogExerciseInput): Promise<AdminCatalogExercise> {
    return this.unwrap(await this.baseCatalog.update(id, input, normalizeSearch(input.name)), input.name);
  }

  /** In use (routines or history) -> 409: deleting it would cut everybody's progression. */
  async deleteBaseExercise(id: string): Promise<void> {
    const result = await this.baseCatalog.remove(id);
    if (result === 'missing') throw exerciseNotFound();
    if (result === 'in-use') {
      throw new ConflictError('CATALOG_EXERCISE_IN_USE', 'The exercise is used in routines or history: rename it instead');
    }
  }

  private unwrap(result: BaseWriteResult, name: string): AdminCatalogExercise {
    if (result.status === 'missing') throw exerciseNotFound();
    if (result.status === 'conflict') throw new ConflictError('CATALOG_EXERCISE_EXISTS', `"${name}" already exists in the catalog`);
    return result.exercise;
  }
}
