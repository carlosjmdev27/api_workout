import { Router } from 'express';
import type { ProgressController } from '../controllers/progress.controller.js';
import { validateParams } from '../middlewares/validate.middleware.js';
import { progressParamsSchema } from '../schemas/params.schema.js';

/** Mounted after requireAuth: only the logged-in user's sessions are read. */
export function createProgressRouter(controller: ProgressController): Router {
  const router = Router();

  router.get('/progress/exercises', controller.listExercises);
  router.get('/progress/exercises/:catalogExerciseId', validateParams(progressParamsSchema), controller.exerciseDetail);

  return router;
}
