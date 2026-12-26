import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { makeAuthMiddleware } from './auth.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createDirectoryRouter } from './routes/directory.js';
import { createEligibilityRouter } from './routes/eligibility.js';
import { createFeedbackRouter } from './routes/feedback.js';
import { createFirebaseRouter } from './routes/firebase.js';
import { createGuidesRouter } from './routes/guides.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createRequestsRouter } from './routes/requests.js';
import { createTemplatesRouter } from './routes/templates.js';
import { createTriageRouter } from './routes/triage.js';
import { createWorkshopsRouter } from './routes/workshops.js';
import { LEGAL_CATEGORIES } from './validators.js';

export function createApp(db, config) {
  const app = express();
  const authMw = makeAuthMiddleware(db, config.jwtSecret);

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '512kb' }));

  // Health & metadata
  app.get('/api/health', (_req, res) => {
    const dbCheck = db.prepare('SELECT 1 AS ok').get();
    res.json({
      status: 'ok',
      service: 'AidLink Legal Awareness & Legal Aid API',
      database: dbCheck?.ok === 1 ? 'connected' : 'error',
      categories: LEGAL_CATEGORIES,
      timestamp: new Date().toISOString(),
    });
  });

  // Feature API routes
  app.use('/api/auth', createAuthRouter(db, config, authMw));
  app.use('/api/dashboard', createDashboardRouter(db, authMw));
  app.use('/api/guides', createGuidesRouter(db, authMw));
  app.use('/api/directory', createDirectoryRouter(db));
  app.use('/api/requests', createRequestsRouter(db, config, authMw));
  app.use('/api/eligibility', createEligibilityRouter(db, authMw));
  app.use('/api/templates', createTemplatesRouter(db));
  app.use('/api/workshops', createWorkshopsRouter(db, authMw));
  app.use('/api/triage', createTriageRouter(db));
  app.use('/api/firebase', createFirebaseRouter(db, authMw));
  app.use('/api/notifications', createNotificationsRouter(db, authMw));
  app.use('/api/feedback', createFeedbackRouter(db, authMw));
  app.use('/api/admin', createAdminRouter(db, authMw));

  // Unknown API routes -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve built React frontend if available
  const distDir = config.frontendDistDir;
  if (distDir && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    console.error('[AidLink API Error]', err?.message || err);
    res.status(err?.status || 500).json({
      error: config.nodeEnv === 'production' ? 'Internal server error.' : err?.message || 'Internal server error.',
    });
  });

  return app;
}
