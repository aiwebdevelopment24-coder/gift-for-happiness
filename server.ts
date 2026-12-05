import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import createConsignmentHandler from './api/create-consignment';
import steadfastBalanceHandler from './api/steadfast-balance';
import generateCaptionHandler from './api/generate-caption';
import trackCourierHandler from './api/track-courier';
import autofillBookingHandler from './api/autofill-booking';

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

  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const port = process.env.PORT || 3000;
  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
  });
}

startServer();
