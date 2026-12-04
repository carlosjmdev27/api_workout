import compression from 'compression';
import express, { type Express, type RequestHandler } from 'express';
import type { AdminController } from './controllers/admin.controller.js';
import type { AuthController } from './controllers/auth.controller.js';
import type { CatalogController } from './controllers/catalog.controller.js';
import type { ExportController } from './controllers/export.controller.js';
import type { ProfileController } from './controllers/profile.controller.js';
import type { ProgressController } from './controllers/progress.controller.js';
import type { DayExerciseController } from './controllers/day-exercise.controller.js';
import type { RoutineController } from './controllers/routine.controller.js';
import type { SessionController } from './controllers/session.controller.js';
import type { WorkoutDayController } from './controllers/workout-day.controller.js';
import { requestContext } from './logging/request-context.js';
import { jsonBodyParser } from './middlewares/body-parser.middleware.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { apiRateLimit } from './middlewares/rate-limit.middleware.js';
import { securityMiddlewares } from './middlewares/security.middleware.js';
import { serveSpa } from './middlewares/spa.middleware.js';
import { createAdminRouter } from './routes/admin.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createCatalogRouter } from './routes/catalog.routes.js';
import { createDayExerciseRouter } from './routes/day-exercise.routes.js';
import { createExportRouter } from './routes/export.routes.js';
import { createHealthRouter } from './routes/health.routes.js';
import { createProfileRouter } from './routes/profile.routes.js';
import { createProgressRouter } from './routes/progress.routes.js';
import { createRoutineRouter } from './routes/routine.routes.js';
import { createSessionRouter } from './routes/session.routes.js';
import { createWorkoutDayRouter } from './routes/workout-day.routes.js';

export interface AppControllers {
  auth: AuthController;
  routine: RoutineController;
  workoutDay: WorkoutDayController;
  dayExercise: DayExerciseController;
  session: SessionController;
  catalog: CatalogController;
  profile: ProfileController;
  progress: ProgressController;
  exportData: ExportController;
  admin: AdminController;
}

export interface AppDependencies {
  /** Only when the web runs on another origin (dev); undefined = same origin, no CORS. */
  corsOrigin: string | undefined;
  /** Built React app to serve (production, single service); null = API only. */
  publicDir: string | null;
  isProduction: boolean;
  /** Number of reverse proxies in front (0 = none). */
  trustProxy: number;
  /** Rejects requests without a valid bearer token. */
  requireAuth: RequestHandler;
  controllers: AppControllers;
}

/** Builds the Express app. Receives its dependencies so it can be tested in isolation. */
export function createApp(deps: AppDependencies): Express {
  const { corsOrigin, publicDir, isProduction, trustProxy, requireAuth, controllers } = deps;
  const app = express();

  app.disable('x-powered-by');
  app.use(requestContext()); // First: every log line of the request carries its id.
  // Behind a proxy (nginx, Railway), req.ip must be the client's IP (X-Forwarded-For) for rate limiting.
  if (trustProxy > 0) app.set('trust proxy', trustProxy);
  app.use(securityMiddlewares(corsOrigin));
  app.use(compression()); // gzip for the JS bundle and JSON (no nginx in front on Railway).
  app.use(jsonBodyParser());

  // Every API request except the health check counts against the general limit.
  app.use('/api', apiRateLimit());

  // Public.
  app.use('/api', createHealthRouter());
  app.use('/api', createAuthRouter(controllers.auth, requireAuth));

  // Everything below requires a session.
  app.use('/api', requireAuth);
  app.use('/api', createRoutineRouter(controllers.routine));
  app.use('/api', createWorkoutDayRouter(controllers.workoutDay));
  app.use('/api', createCatalogRouter(controllers.catalog)); // Before /exercises/:exerciseId.
  app.use('/api', createDayExerciseRouter(controllers.dayExercise));
  app.use('/api', createSessionRouter(controllers.session));
  app.use('/api', createProfileRouter(controllers.profile));
  app.use('/api', createProgressRouter(controllers.progress));
  app.use('/api', createExportRouter(controllers.exportData));
  app.use('/api', createAdminRouter(controllers.admin)); // Role 'admin' checked inside.

  // Web (production): static files + SPA fallback for every non-/api GET.
  if (publicDir) app.use(serveSpa(publicDir));

  app.use(notFoundHandler);
  app.use(errorHandler(isProduction));

  return app;
}
