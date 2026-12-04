import type { Request, Response } from 'express';
import type { CatalogExerciseInput, UserStatusUpdate } from '@gym/shared';
import { userIdOf } from '../middlewares/auth.middleware.js';
import type { AdminUserParams, CatalogParams } from '../schemas/params.schema.js';
import type { AdminService } from '../services/admin.service.js';
import { sendNoContent, sendSuccess } from './response.js';

type NoParams = Record<string, string>;

/** HTTP layer of /api/admin (every route behind requireAdmin). */
export class AdminController {
  private readonly service: AdminService;

  constructor(service: AdminService) {
    this.service = service;
  }

  overview = async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.overview());
  };

  listUsers = async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.listUsers());
  };

  updateStatus = async (req: Request<AdminUserParams, unknown, UserStatusUpdate>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.updateStatus(userIdOf(req), req.params.userId, req.body));
  };

  listCatalog = async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.listBaseExercises());
  };

  createExercise = async (req: Request<NoParams, unknown, CatalogExerciseInput>, res: Response): Promise<void> => {
    sendSuccess(res, 201, await this.service.createBaseExercise(req.body));
  };

  updateExercise = async (req: Request<CatalogParams, unknown, CatalogExerciseInput>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.updateBaseExercise(req.params.catalogId, req.body));
  };

  deleteExercise = async (req: Request<CatalogParams>, res: Response): Promise<void> => {
    await this.service.deleteBaseExercise(req.params.catalogId);
    sendNoContent(res);
  };
}
