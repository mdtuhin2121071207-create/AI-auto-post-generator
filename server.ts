import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  checkAccessStatus,
  processPhoneImportRequest,
  verifyAccessAttempt,
} from './src/server/phoneImportService.ts';
import { processPageSpeedRequest } from './src/server/pageSpeedService.ts';
import {
  importLabelsFromBloggerBlogs,
  listUserBloggerBlogs,
  publishPostToBlogger,
  requestSearchConsoleIndexing,
} from './src/server/googleBloggerService.ts';
import {
  processPhotoAiCleanRequest,
  testGeminiConnection,
} from './src/server/photoAiService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/access-check', (req, res) => {
    const accessCode = req.header('x-access-code');
    res.json(checkAccessStatus(accessCode));
  });

  app.post('/api/access-check', (req, res) => {
    const provided =
      typeof req.body?.accessCode === 'string'
        ? req.body.accessCode
        : req.header('x-access-code');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = verifyAccessAttempt(provided, clientIp);
    res.status(result.status).json(result.body);
  });

  app.post('/api/import-phone-url', async (req, res) => {
    const accessCode = req.header('x-access-code');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await processPhoneImportRequest(
      req.body ?? {},
      accessCode,
      clientIp,
      req.header('authorization')
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/pagespeed-score', async (req, res) => {
    const accessCode = req.header('x-access-code');
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await processPageSpeedRequest(req.body ?? {}, accessCode, clientIp);
    res.status(result.status).json(result.body);
  });

  app.post('/api/blogger/blogs', async (req, res) => {
    const result = await listUserBloggerBlogs(req.header('authorization'));
    res.status(result.status).json(result.body);
  });

  app.post('/api/blogger/publish', async (req, res) => {
    const result = await publishPostToBlogger(req.header('authorization'), req.body ?? {});
    res.status(result.status).json(result.body);
  });

  app.post('/api/search-console/index', async (req, res) => {
    const result = await requestSearchConsoleIndexing(
      req.header('authorization'),
      req.body ?? {}
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/blogger/labels', async (req, res) => {
    const result = await importLabelsFromBloggerBlogs(
      req.header('authorization'),
      req.body ?? {}
    );
    res.status(result.status).json(result.body);
  });

  app.post('/api/photo-ai/clean', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await processPhotoAiCleanRequest(req.body ?? {}, clientIp);
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/test', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const result = await testGeminiConnection(req.body?.model, clientIp);
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        immutable: true,
        index: false,
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpecPress Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
