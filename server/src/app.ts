import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { requireTrustedOrigin } from './middleware/auth.js';
import { errorHandler, routeNotFound } from './middleware/error.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { api } from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      serializers: {
        req: (r: { method: string; url: string }) => ({ method: r.method, url: r.url.split('?')[0] }),
        res: (r: { statusCode: number }) => ({ status: r.statusCode }),
      },
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
    }),
  );
  app.use('/api', cors({ origin: env.allowedOrigins, credentials: true, maxAge: 600 }), apiLimiter);
  app.use('/api', express.json({ limit: '100kb' }), cookieParser(), requireTrustedOrigin);
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', api);
  app.use('/api', routeNotFound);

  // When the built client is present, serve it too, so one service can host everything.
  const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (existsSync(path.join(client, 'index.html'))) {
    app.use('/assets', express.static(path.join(client, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(client, { maxAge: 0 }));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(client, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
