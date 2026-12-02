import type { Request, Response } from 'express';
import { userIdOf } from '../middlewares/auth.middleware.js';
import type { ProgressParams } from '../schemas/params.schema.js';
import type { ProgressService } from '../services/progress.service.js';
import { sendSuccess } from './response.js';

/** HTTP layer for /api/progress/* (global progression per exercise). */
export class ProgressController {
  private readonly service: ProgressService;

  constructor(service: ProgressService) {
    this.service = service;
  }

  listExercises = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.listTrained(userIdOf(req)));
  };

  exerciseDetail = async (req: Request<ProgressParams>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.exerciseDetail(userIdOf(req), req.params.catalogExerciseId));
  };
}
