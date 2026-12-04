import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import pool from './db/pool';

import dmRouter from './api/dmRouter';
import observerRouter, { stopObserverAutoplay } from './api/observerRouter';
import { regionalRouter } from './api/regionalRouter';
import tellerRouter from './api/tellerRouter';
import directorRouter from './api/directorRouter';
import storyRouter from './api/storyRouter';
import { rulesRouter } from './api/rulesRouter';
import { healthRouter } from './api/healthRouter';
import { peopleRouter } from './api/peopleRouter';
import { diagnosticsRouter } from './api/diagnosticsRouter';
import { ensureCellTagsTable } from './engine/cellTags';
import { ensureArcTable } from './engine/threads/storyArcs';
import { migrate } from './db/migrate';
import { unloadModel } from './engine/llm';

// .env is loaded by db/pool (imported above) from simulation-engine/.env, wherever the server is started.
dotenv.config({ path: path.join(__dirname, '../.env') });

const app = express();
// Only the local player client may call the API from a browser.
// Override with a comma-separated CORS_ORIGINS list in .env if needed.
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }
  next(err);
});

app.get('/healthz', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false, error: 'Database unavailable' });
  }
});
app.use(express.static(path.join(__dirname, '../dist-client')));
app.use(express.static(path.join(__dirname, '../public')));

app.get(['/dashboard', '/observer'], (req, res) => {
  res.sendFile(path.join(__dirname, '../dist-client/index.html'));
});

app.get('/play', (_req, res) => {
  res.sendFile(path.join(__dirname, '../dist-client/play.html'));
});

app.use('/api/dm', dmRouter);
app.use('/api/observer', observerRouter);
app.use('/api/regional', regionalRouter);
app.use('/teller', tellerRouter);
app.use('/api/dm/story', directorRouter);
app.use('/api/story', storyRouter);
app.use('/api/rules', rulesRouter);
app.use('/api/health', healthRouter);
app.use('/api/people', peopleRouter);
app.use('/api/diagnostics', diagnosticsRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status >= 500) {
    console.error('[server] Unhandled route error:', err);
  }
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : (err?.message || 'Request failed') });
});

const PORT = Number(process.env.PORT) || 3000;
// Bind to loopback by default so other machines on the network can't reach
// unauthenticated routes like /api/observer/reset. Set HOST=0.0.0.0 to expose it.
const HOST = process.env.HOST || '127.0.0.1';
let httpServer: ReturnType<typeof app.listen> | null = null;

async function startServer() {
  // Ensure schema and tables are ready before serving requests; fail fast on broken DB state.
  await ensureCellTagsTable(pool);
  await ensureArcTable(pool);
  await migrate(pool);
  httpServer = app.listen(PORT, HOST, () => {
    console.log(`Simulation Engine Server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});

// Ctrl+C or closing the server: free the model's memory and drain DB connections on the way out.
let shuttingDown = false;
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK'] as const) {
  process.on(sig, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    stopObserverAutoplay();
    const forceTimer = setTimeout(() => process.exit(1), 5000);
    forceTimer.unref();
    const closeHttp = () =>
      new Promise<void>((resolve) => {
        if (!httpServer) return resolve();
        httpServer.close(() => resolve());
      });
    Promise.all([closeHttp(), unloadModel().catch(() => {})])
      .then(() => pool.end().catch(() => {}))
      .finally(() => {
        clearTimeout(forceTimer);
        process.exit(0);
      });
  });
}

