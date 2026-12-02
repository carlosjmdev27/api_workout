import { Router } from 'express';
import { catalogExerciseInputSchema, catalogQuerySchema } from '@gym/shared';
import type { CatalogController } from '../controllers/catalog.controller.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware.js';
import { catalogParamsSchema } from '../schemas/params.schema.js';

/** Mounted before the day-exercise router so "/exercises/catalog" is never read as an id. */
export function createCatalogRouter(controller: CatalogController): Router {
  const router = Router();

  router.get('/exercises/catalog', validateQuery(catalogQuerySchema), controller.search);
  router.post('/exercises/catalog', validateBody(catalogExerciseInputSchema), controller.create);
  // Before "/exercises/catalog/:catalogId" so "custom" is never read as an id.
  router.get('/exercises/catalog/custom', controller.listCustom);
  router.put('/exercises/catalog/:catalogId', validateParams(catalogParamsSchema), validateBody(catalogExerciseInputSchema), controller.update);
  router.delete('/exercises/catalog/:catalogId', validateParams(catalogParamsSchema), controller.remove);

  return router;
}
