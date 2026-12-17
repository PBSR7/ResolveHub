import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './routes/authRoutes.js';
import { ticketRoutes } from './routes/ticketRoutes.js';
import { authenticate, requireAdmin } from './middleware/auth.js';
import { stats } from './controllers/dashboardController.js';
import { agents } from './controllers/ticketController.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp({
  jwtSecret,
  origin = 'http://localhost:5173',
  production = false,
  trustProxy = false,
}) {
  const app = express();
  app.disable('x-powered-by');
  // Behind Render's load balancer: trust one proxy hop so rate limiting sees real client IPs.
  app.set('trust proxy', trustProxy);
  app.use(helmet({ strictTransportSecurity: production ? undefined : false }));
  app.use(cors({ origin }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'unavailable',
      database: ready ? 'connected' : 'disconnected',
    });
  });
  // While MongoDB is unreachable, answer with a clear 503 instead of a generic 500
  // (or a request stuck in Mongoose's 10 s command buffer during reconnects).
  app.use('/api', (_req, res, next) => {
    if (mongoose.connection.readyState === 1) return next();
    res.status(503).json({ message: 'Service temporarily unavailable. Please try again shortly.' });
  });
  app.use('/api/auth', authRoutes(jwtSecret));
  app.use('/api/tickets', authenticate(jwtSecret), ticketRoutes);
  app.get('/api/dashboard/stats', authenticate(jwtSecret), stats);
  app.get('/api/users/agents', authenticate(jwtSecret), requireAdmin, agents);
  app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
  const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  if (existsSync(dist)) {
    // Vite emits content-hashed files in /assets, so they can be cached for a year.
    app.use(
      '/assets',
      express.static(`${dist}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }),
    );
    app.use(express.static(dist, { index: false, maxAge: 0 }));
    app.get('/{*path}', (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile('index.html', { root: dist });
    });
  }
  app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
  app.use(errorHandler);
  return app;
}
