import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { Matchmaker } from './server/matchmaker.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrap() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';
  const serveStatic = process.env.SERVE_STATIC !== 'false';
  const corsOrigin = (process.env.CORS_ORIGIN || '*').trim();

  const matchmaker = new Matchmaker();

  app.get('/api/health', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.json({
      ok: true,
      mode: isProd ? 'production' : 'development',
      serveStatic,
      ...matchmaker.getStats(),
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (serveStatic) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'Remix Drift Arena 3D Multiplayer Server',
        wsPath: '/ws',
        healthPath: '/api/health',
      });
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    matchmaker.handleSocketConnection(ws);
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = request.url?.split('?')[0] ?? '';
    if (urlPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  const shutdown = (signal: string) => {
    console.log(`[Drift Arena Server] Received ${signal}, closing cleanly...`);
    wss.clients.forEach((client) => {
      try {
        client.close(1001, 'Server shutting down');
      } catch {
        // Ignore socket close error
      }
    });
    wss.close(() => {
      httpServer.close(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(
      `[Drift Arena Server] Listening on http://0.0.0.0:${port} (${isProd ? 'prod' : 'dev'}, static=${isProd ? serveStatic : 'vite'})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Drift Arena Server:', err);
  process.exit(1);
});
