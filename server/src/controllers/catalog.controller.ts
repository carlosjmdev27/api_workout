import type { Request, Response } from 'express';
import type { CatalogExerciseInput, CatalogQuery } from '@gym/shared';
import type { CatalogService } from '../services/catalog.service.js';
import { userIdOf } from '../middlewares/auth.middleware.js';
import type { CatalogParams } from '../schemas/params.schema.js';
import { sendNoContent, sendSuccess } from './response.js';

type NoParams = Record<string, string>;

/** HTTP layer for the exercise catalog. */
export class CatalogController {
  private readonly service: CatalogService;

  constructor(service: CatalogService) {
    this.service = service;
  }

  search = async (req: Request<NoParams, unknown, unknown, CatalogQuery>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.search(userIdOf(req), req.query));
  };

  create = async (req: Request<NoParams, unknown, CatalogExerciseInput>, res: Response): Promise<void> => {
    sendSuccess(res, 201, await this.service.createCustom(userIdOf(req), req.body));
  };

  listCustom = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.listCustom(userIdOf(req)));
  };

  update = async (req: Request<CatalogParams, unknown, CatalogExerciseInput>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.updateCustom(userIdOf(req), req.params.catalogId, req.body));
  };

  remove = async (req: Request<CatalogParams>, res: Response): Promise<void> => {
    await this.service.deleteCustom(userIdOf(req), req.params.catalogId);
    sendNoContent(res);
  };
}
