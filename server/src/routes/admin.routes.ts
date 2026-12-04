import { Router } from 'express';
import { catalogExerciseInputSchema, userStatusUpdateSchema } from '@gym/shared';
import type { AdminController } from '../controllers/admin.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validateBody, validateParams } from '../middlewares/validate.middleware.js';
import { adminUserParamsSchema, catalogParamsSchema } from '../schemas/params.schema.js';

/** Administration panel. Mounted behind requireAuth; every route also requires role 'admin'. */
export function createAdminRouter(controller: AdminController): Router {
  const router = Router();
  router.use('/admin', requireAdmin);

  router.get('/admin/overview', controller.overview);
  router.get('/admin/users', controller.listUsers);
  router.patch('/admin/users/:userId/status', validateParams(adminUserParamsSchema), validateBody(userStatusUpdateSchema), controller.updateStatus);
  router.get('/admin/catalog', controller.listCatalog);
  router.post('/admin/catalog', validateBody(catalogExerciseInputSchema), controller.createExercise);
  router.put('/admin/catalog/:catalogId', validateParams(catalogParamsSchema), validateBody(catalogExerciseInputSchema), controller.updateExercise);
  router.delete('/admin/catalog/:catalogId', validateParams(catalogParamsSchema), controller.deleteExercise);

  return router;
}
