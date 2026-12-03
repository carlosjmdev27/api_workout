import { Router } from 'express';
import { weeklyVolumeQuerySchema } from '@gym/shared';
import type { ProgressController } from '../controllers/progress.controller.js';
import { validateParams, validateQuery } from '../middlewares/validate.middleware.js';
import { dayParamsSchema, progressParamsSchema, sessionParamsSchema } from '../schemas/params.schema.js';

/** Mounted after requireAuth: only the logged-in user's sessions are read. */
export function createProgressRouter(controller: ProgressController): Router {
  const router = Router();

  router.get('/progress/exercises', controller.listExercises);
  router.get('/progress/exercises/:catalogExerciseId', validateParams(progressParamsSchema), controller.exerciseDetail);
  router.get('/progress/weekly-volume', validateQuery(weeklyVolumeQuerySchema), controller.weeklyVolume);
  // Session summary: personal records beaten in that session (any routine).
  router.get('/sessions/:sessionId/records', validateParams(sessionParamsSchema), controller.sessionRecords);
  // Active workout: last mark of each exercise of the day, from any routine.
  router.get('/days/:dayId/last-marks', validateParams(dayParamsSchema), controller.lastMarks);

  return router;
}
