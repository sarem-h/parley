import { createAdaptorServer } from '@hono/node-server';
import type { Server as HttpServer } from 'node:http';
import { cors } from 'hono/cors';
import { Hono } from 'hono';
import { logger as honoLogger } from 'hono/logger';
import { config } from './config.js';
import './db.js';
import { callsRoutes } from './routes/calls.js';
import { transcriptRoutes } from './routes/transcript.js';
import { webhookRoutes } from './routes/webhook.js';
import { logger } from './logger.js';
import { createSocketServer } from './ws/hub.js';

const app = new Hono();

app.use('*', honoLogger((message) => logger.debug(message)));
app.use(
  '/api/*',
  cors({
    origin: `http://localhost:${config.webPort}`,
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
  }),
);

app.get('/api/health', (c) => {
  return c.json({ ok: true, service: 'parley-api', time: new Date().toISOString() });
});

app.route('/api/calls', callsRoutes);
app.route('/api/internal/transcript', transcriptRoutes);
app.route('/api/webhook', webhookRoutes);

const server = createAdaptorServer({ fetch: app.fetch }) as HttpServer;
createSocketServer(server);

server.listen(config.port, () => {
  logger.info({ port: config.port, webPort: config.webPort }, 'Parley API listening');
});