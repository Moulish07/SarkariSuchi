import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { attachSession } from './middleware/auth.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { generalApiLimiter } from './middleware/rateLimiter.js';
import { adminAuthRouter } from './modules/admin/admin.auth.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { admitCardsRouter } from './modules/admitCards/admitCards.routes.js';
import { answerKeysRouter } from './modules/answerKeys/answerKeys.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { examEventsRouter } from './modules/examEvents/examEvents.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { homeRouter } from './modules/home/home.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';
import { resultsRouter } from './modules/results/results.routes.js';
import { seoRouter } from './modules/seo/seo.routes.js';
import { taxonomyRouter } from './modules/taxonomy/taxonomy.routes.js';
import { usersRouter } from './modules/users/users.routes.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp() {
  const app = express();
  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim());

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
      contentSecurityPolicy:
        env.NODE_ENV === 'production'
          ? {
              directives: env.ADSENSE_ENABLED
                ? {
                    defaultSrc: ["'self'"],
                    scriptSrc: [
                      "'self'",
                      "'unsafe-inline'",
                      'https://pagead2.googlesyndication.com',
                      'https://*.googlesyndication.com',
                      'https://*.doubleclick.net',
                      'https://*.adtrafficquality.google',
                      'https://*.google.com',
                    ],
                    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
                    imgSrc: ["'self'", 'data:', 'https:'],
                    connectSrc: [
                      "'self'",
                      'https://pagead2.googlesyndication.com',
                      'https://*.googlesyndication.com',
                      'https://*.doubleclick.net',
                      'https://*.adtrafficquality.google',
                      'https://*.google.com',
                      'https://*.google-analytics.com',
                    ],
                    frameSrc: [
                      "'self'",
                      'https://googleads.g.doubleclick.net',
                      'https://*.googlesyndication.com',
                      'https://*.doubleclick.net',
                      'https://*.adtrafficquality.google',
                      'https://*.google.com',
                    ],
                    frameAncestors: ["'none'"],
                    baseUri: ["'self'"],
                    formAction: ["'self'"],
                  }
                : {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
                    imgSrc: ["'self'", 'data:', 'https:'],
                    connectSrc: ["'self'"],
                    frameAncestors: ["'none'"],
                    baseUri: ["'self'"],
                    formAction: ["'self'"],
                  },
            }
          : false,
    })
  );

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // SEO endpoints (robots.txt & dynamic sitemap.xml)
  app.use('/', seoRouter);

  // Defense-in-depth Origin check on state-changing API requests (complements SameSite=Lax cookies)
  app.use('/api', (req: Request, _res: Response, next: NextFunction) => {
    if (STATE_CHANGING_METHODS.has(req.method) && req.headers.origin) {
      if (!allowedOrigins.includes(req.headers.origin)) {
        next(new AppError(403, 'CSRF_ORIGIN_MISMATCH', 'Request origin is not permitted.'));
        return;
      }
    }
    next();
  });

  app.use('/api', generalApiLimiter, attachSession);

  // Prevent proxy/browser caching of authenticated endpoints
  const noStore = (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  };

  // Lightweight liveness probe (zero DB query — keeps Render from 502ing while Neon wakes)
  app.get('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, ts: Date.now() });
  });

  // Public runtime UI config (zero DB query; safe non-secret monetization flags)
  app.get('/api/config/public', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    const clientId = env.ADSENSE_CLIENT_ID?.trim() || '';
    const validClient = /^ca-pub-\d{10,20}$/.test(clientId);
    res.json({
      ads: {
        enabled: env.ADSENSE_ENABLED && validClient,
        clientId: validClient ? clientId : '',
        previewSlots: env.AD_PREVIEW_SLOTS,
        slots: {
          'home-mid-feed': env.ADSENSE_SLOT_HOME?.trim() || '',
          'jobs-listing-bottom': env.ADSENSE_SLOT_LISTING?.trim() || '',
          'job-detail-rail': env.ADSENSE_SLOT_DETAIL?.trim() || '',
        },
      },
    });
  });

  app.use('/api/health', healthRouter);
  app.use('/api/home', homeRouter);
  app.use('/api/taxonomy', taxonomyRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/admit-cards', admitCardsRouter);
  app.use('/api/results', resultsRouter);
  app.use('/api/answer-keys', answerKeysRouter);
  app.use('/api/exam-events', examEventsRouter);
  app.use('/api/auth', noStore, authRouter);
  app.use('/api/user', noStore, usersRouter);
  app.use('/api/admin/auth', noStore, adminAuthRouter);
  app.use('/api/admin', noStore, adminRouter);

  // Serve built React SPA in production when client/dist is present
  if (env.NODE_ENV === 'production') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist, { maxAge: '1d', index: false }));
      app.get('*', (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(clientDist, 'index.html'));
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
