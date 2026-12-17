import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import * as helmetModule from 'helmet';
import { pinoHttp } from 'pino-http';

import { env, isProduction } from './config/env.js';
import { errorHandler, notFoundHandler } from './shared/middleware/error-handler.js';
import { globalRateLimit } from './shared/middleware/rate-limit.js';
import {
  jsonOnlyMutations,
  originCheck,
  requestId,
} from './shared/middleware/request-guards.js';
import { logger } from './shared/utils/logger.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { categoriesRoutes } from './modules/categories/categories.routes.js';
import { componentBatchesRoutes } from './modules/component-batches/component-batches.routes.js';
import { componentsRoutes } from './modules/components/components.routes.js';
import { partsLookupRoutes } from './modules/parts-lookup/parts-lookup.routes.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { manufacturersRoutes } from './modules/manufacturers/manufacturers.routes.js';
import { productionRoutes } from './modules/production/production.routes.js';
import { productsRoutes } from './modules/products/products.routes.js';
import { storageRoutes } from './modules/storage/storage.routes.js';
import { suppliersRoutes } from './modules/suppliers/suppliers.routes.js';
import { traceRoutes } from './modules/trace/trace.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';

/**
 * Assembles the app without binding a port, so integration tests can drive it
 * through supertest. server.ts owns listen().
 *
 * Middleware order matters: a misplaced entry silently fails to apply to the
 * requests you think it does.
 */
/**
 * helmet ships dual ESM/CJS types with no `types` condition in its exports, so
 * how the default import is modelled depends on the compiler options in play —
 * Vercel's builder typechecks with its own, and there `helmet` and
 * `helmetModule.default` both come back as the module namespace rather than the
 * middleware factory ("has no call signatures"). At runtime under real ESM
 * `default` IS the factory, so the shape is asserted here rather than inferred.
 */
const helmet = (helmetModule as unknown as { default: () => RequestHandler })
  .default;

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  // 1. request id, 2. logging
  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as express.Request).id ?? 'unknown',
      customProps: (req) => ({ userId: (req as express.Request).user?.id }),
    }),
  );

  // 3. security headers
  app.use(helmet());

  // 4. CORS in development only — production is same-origin via the Next rewrite
  if (!isProduction) {
    app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  }

  // 5. CSRF surface: JSON-only mutations and an Origin check against WEB_ORIGIN
  app.use(jsonOnlyMutations);
  app.use(originCheck);

  // 6. body parsing, capped at 1 MB
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // 7. broad rate limit; the login route adds its own tighter limiter
  app.use(globalRateLimit);

  // 8. routes
  app.use('/health', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);

  // M1 master data
  app.use('/api/v1/categories', categoriesRoutes);
  app.use('/api/v1/manufacturers', manufacturersRoutes);
  app.use('/api/v1/suppliers', suppliersRoutes);
  app.use('/api/v1/components', componentsRoutes);
  app.use('/api/v1/parts', partsLookupRoutes);
  app.use('/api/v1/products', productsRoutes);

  // M2 inbound inventory
  app.use('/api/v1/component-batches', componentBatchesRoutes);
  app.use('/api/v1/storage', storageRoutes);

  // M3 production
  app.use('/api/v1/production', productionRoutes);

  // M4 traceability and the dashboard
  app.use('/api/v1/trace', traceRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);

  // 9. unmatched, then 10. the single error mapping — must be last
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
