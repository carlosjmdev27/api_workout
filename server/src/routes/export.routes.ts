import { Router } from 'express';
import { exportQuerySchema } from '@gym/shared';
import type { ExportController } from '../controllers/export.controller.js';
import { validateQuery } from '../middlewares/validate.middleware.js';

/** Mounted after requireAuth: exports only the logged-in user's data. */
export function createExportRouter(controller: ExportController): Router {
  const router = Router();

  router.get('/profile/export', validateQuery(exportQuerySchema), controller.download);

  return router;
}
