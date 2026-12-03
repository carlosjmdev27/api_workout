import type { Request, Response } from 'express';
import type { WeeklyVolumeQuery } from '@gym/shared';
import { userIdOf } from '../middlewares/auth.middleware.js';
import type { DayParams, ProgressParams, SessionParams } from '../schemas/params.schema.js';
import type { ProgressService } from '../services/progress.service.js';
import { sendSuccess } from './response.js';

/** HTTP layer for /api/progress/* (global progression, weekly volume) and the last marks of a day. */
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

  /** req.query was replaced by the parsed WeeklyVolumeQuery (validateQuery). */
  weeklyVolume = async (req: Request<Record<string, string>, unknown, unknown, WeeklyVolumeQuery>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.weeklyVolume(userIdOf(req), req.query));
  };

  sessionRecords = async (req: Request<SessionParams>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.sessionRecords(userIdOf(req), req.params.sessionId));
  };

  lastMarks = async (req: Request<DayParams>, res: Response): Promise<void> => {
    sendSuccess(res, 200, await this.service.lastMarks(userIdOf(req), req.params.dayId));
  };
}
