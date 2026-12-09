import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const allowedHosts = ['.run.app', 'localhost', '127.0.0.1'];
    if (process.env.APP_URL) {
      try {
        allowedHosts.push(new URL(process.env.APP_URL).hostname);
      } catch {
        // Ignore invalid APP_URL
      }
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true',
        forwardConsole: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mission Department server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
