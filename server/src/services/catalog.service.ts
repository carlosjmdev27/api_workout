import {
  normalizeSearch,
  searchCatalog,
  type CatalogExercise,
  type CatalogExerciseInput,
  type CatalogQuery,
} from '@gym/shared';
import { BusinessRuleError, ConflictError, NotFoundError } from '../errors/app-error.js';
import type { CatalogRepository } from '../repositories/catalog.repository.js';

const exists = (name: string): ConflictError => new ConflictError('CATALOG_EXERCISE_EXISTS', `"${name}" already exists in the catalog`);

/** Another user's id answers 404 too: never reveals it exists. */
const notOwn = (): NotFoundError => new NotFoundError('CATALOG_EXERCISE_NOT_FOUND', 'Custom exercise not found');

/** Business logic of the exercise catalog: base list shared by everyone + custom exercises per user. */
export class CatalogService {
  private readonly catalog: CatalogRepository;

  constructor(catalog: CatalogRepository) {
    this.catalog = catalog;
  }

  /** Word-based, accent/case-insensitive search (same algorithm as the client). */
  async search(userId: string, query: CatalogQuery): Promise<CatalogExercise[]> {
    const items = await this.catalog.list(userId, query.muscle);
    return searchCatalog(items, query.q ?? '');
  }

  async createCustom(userId: string, input: CatalogExerciseInput): Promise<CatalogExercise> {
    const created = await this.catalog.createCustom(userId, input, normalizeSearch(input.name));
    if (!created) throw exists(input.name);
    return created;
  }

  listCustom(userId: string): Promise<CatalogExercise[]> {
    return this.catalog.listCustom(userId);
  }

  async updateCustom(userId: string, id: string, input: CatalogExerciseInput): Promise<CatalogExercise> {
    const result = await this.catalog.updateCustom(userId, id, input, normalizeSearch(input.name));
    if (result.status === 'missing') throw notOwn();
    if (result.status === 'conflict') throw exists(input.name);
    return result.exercise;
  }

  /** Routine exercises that used it stay (unlinked); the history is untouched. */
  async deleteCustom(userId: string, id: string): Promise<void> {
    if (!(await this.catalog.deleteCustom(userId, id))) throw notOwn();
  }

  /** Used when linking a day exercise: the entry must exist and be visible to this user. */
  async assertVisible(userId: string, id: string): Promise<void> {
    if (!(await this.catalog.findVisible(userId, id))) {
      throw new BusinessRuleError('INVALID_CATALOG_EXERCISE', `Catalog exercise ${id} does not exist`);
    }
  }
}
