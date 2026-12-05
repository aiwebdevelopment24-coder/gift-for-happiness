import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import createConsignmentHandler from './api/create-consignment';
import steadfastBalanceHandler from './api/steadfast-balance';
import generateCaptionHandler from './api/generate-caption';
import trackCourierHandler from './api/track-courier';
import autofillBookingHandler from './api/autofill-booking';
import ogHandler, {
  buildLiveOgMeta,
  CRAWLER_USER_AGENT_REGEX,
  injectOgMetaIntoHtml,
  readAppHtmlTemplate
} from './api/og';
import siteLogoHandler from './api/site-logo';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  const isProduction = process.env.NODE_ENV === 'production';
  let vite: any;

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  // Expose ONLY public Supabase config at runtime (never SUPABASE_SERVICE_ROLE_KEY)
  app.get('/api/config', (_req, res) => {
    res.json({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    });
  });

  if (isProduction) {
    app.get('/api/og', (req, res) => {
      void ogHandler(req, res);
    });
  }

  app.get('/api/site-logo', (req, res) => {
    void siteLogoHandler(req, res);
  });

  app.post('/api/create-consignment', (req, res) => {
    void createConsignmentHandler(req, res);
  });

  app.post('/api/steadfast-balance', (req, res) => {
    void steadfastBalanceHandler(req, res);
  });

  // AI Caption Generation Endpoint returning 3 fresh Bengali options (never mentions price, varies every call)
  app.post('/api/generate-caption', (req, res) => {
    void generateCaptionHandler(req, res);
  });

  // Courier Tracking proxy endpoint (never logs or echoes credentials)
  app.post('/api/track-courier', (req, res) => {
    void trackCourierHandler(req, res);
  });

  // Admin Courier Booking multimodal AI autofill endpoint
  app.post('/api/autofill-booking', (req, res) => {
    void autofillBookingHandler(req, res);
  });

  const serveHtmlWithLiveOg = async (req: any, res: any, next: any) => {
    try {
      const templatePath = isProduction
        ? path.resolve(__dirname, 'dist', 'index.html')
        : path.resolve(__dirname, 'index.html');
      const rawTemplate = fs.existsSync(templatePath)
        ? fs.readFileSync(templatePath, 'utf-8')
        : readAppHtmlTemplate();
      const meta = await buildLiveOgMeta(req);
      let finalHtml = injectOgMetaIntoHtml(rawTemplate, meta);
      if (!isProduction && vite) {
        finalHtml = await vite.transformIndexHtml(req.originalUrl, finalHtml);
      }
      res.status(200);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.end(finalHtml);
    } catch (err) {
      next(err);
    }
  };

  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    app.get(['/', '/index.html', '/api/og'], (req, res, next) => {
      void serveHtmlWithLiveOg(req, res, next);
    });

    app.get('*', (req, res, next) => {
      const reqPath = req.path || '';
      const ua = String(req.headers['user-agent'] || '');
      const isViteOrAsset =
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/node_modules/') ||
        /\.[a-zA-Z0-9]{1,8}$/.test(reqPath);

      if (!isViteOrAsset && CRAWLER_USER_AGENT_REGEX.test(ua)) {
        void serveHtmlWithLiveOg(req, res, next);
        return;
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist'), { index: false }));
    app.get('*', (req, res, next) => {
      void serveHtmlWithLiveOg(req, res, next);
    });
  }

  const port = process.env.PORT || 3000;
  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
  });
}

startServer();
