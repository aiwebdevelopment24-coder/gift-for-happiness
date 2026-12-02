import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import createConsignmentHandler from './api/create-consignment';
import steadfastBalanceHandler from './api/steadfast-balance';
import generateCaptionHandler from './api/generate-caption';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());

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
  app.post('/api/track-courier', async (req, res) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const courierName = typeof req.body?.courierName === 'string' ? req.body.courierName.trim() : 'Courier';
      const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      const secretKey = typeof req.body?.secretKey === 'string' ? req.body.secretKey.trim() : '';
      const trackingId = typeof req.body?.trackingId === 'string' ? req.body.trackingId.trim() : '';
      const lower = courierName.toLowerCase();

      if (lower.includes('sundarban')) {
        return res.json({
          success: false,
          message: 'Sundarban is manual only (no API) — update status manually'
        });
      }

      if (!trackingId) {
        return res.json({
          success: false,
          message: `No tracking ID set for ${courierName} — update status manually`
        });
      }

      // Steadfast: requires both API Key and Secret Key
      if (lower.includes('steadfast')) {
        if (!apiKey || !secretKey) {
          return res.json({
            success: false,
            message: 'Steadfast requires both API Key and Secret Key — update status manually'
          });
        }
        const sfRes = await fetch(
          `https://portal.packzy.com/api/v1/status_by_trackingcode/${encodeURIComponent(trackingId)}`,
          {
            method: 'GET',
            headers: {
              'Api-Key': apiKey,
              'Secret-Key': secretKey,
              'Content-Type': 'application/json'
            },
            signal: controller.signal
          }
        );
        if (!sfRes.ok) {
          return res.json({
            success: false,
            message: 'Steadfast API unavailable or rejected credentials — status unchanged'
          });
        }
        const sfData: any = await sfRes.json().catch(() => ({}));
        const raw = String(sfData?.delivery_status || '').toLowerCase();
        let mappedStatus: string | null = null;
        if (raw === 'delivered' || raw === 'partial_delivered') mappedStatus = 'Delivered';
        else if (raw.includes('cancel')) mappedStatus = 'Cancelled';
        else if (raw.includes('return')) mappedStatus = 'Returned';
        else if (raw === 'in_review' || raw === 'pending' || raw === 'hold') mappedStatus = 'Handed Over to Courier';
        else if (raw && raw !== 'unknown') mappedStatus = 'In Transit';

        if (!mappedStatus) {
          return res.json({
            success: false,
            message: `Steadfast returned no status for ${trackingId} — status unchanged`
          });
        }
        return res.json({
          success: true,
          status: mappedStatus,
          statusNote: `Steadfast synced (${raw})`
        });
      }

      // Pathao: requires both Client ID (apiKey) and Client Secret (secretKey) for token flow
      if (lower.includes('pathao')) {
        if (!apiKey || !secretKey) {
          return res.json({
            success: false,
            message: 'Pathao requires both Client ID and Client Secret — update status manually'
          });
        }
        const tokenRes = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/issue-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            client_id: apiKey,
            client_secret: secretKey,
            grant_type: 'client_credentials'
          }),
          signal: controller.signal
        });
        if (!tokenRes.ok) {
          return res.json({
            success: false,
            message: 'Pathao token flow unavailable or rejected credentials — status unchanged'
          });
        }
        const tokenData: any = await tokenRes.json().catch(() => ({}));
        const accessToken = typeof tokenData?.access_token === 'string' ? tokenData.access_token.trim() : '';
        if (!accessToken) {
          return res.json({
            success: false,
            message: 'Pathao did not issue an access token — status unchanged'
          });
        }
        const orderRes = await fetch(
          `https://api-hermes.pathao.com/aladdin/api/v1/orders/${encodeURIComponent(trackingId)}/info`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/json'
            },
            signal: controller.signal
          }
        );
        if (!orderRes.ok) {
          return res.json({
            success: false,
            message: `Pathao tracking lookup failed for ${trackingId} — status unchanged`
          });
        }
        const orderData: any = await orderRes.json().catch(() => ({}));
        const raw = String(orderData?.data?.order_status || orderData?.order_status || '').toLowerCase();
        let mappedStatus: string | null = null;
        if (raw.includes('deliver') && !raw.includes('ongoing')) mappedStatus = 'Delivered';
        else if (raw.includes('return')) mappedStatus = 'Returned';
        else if (raw.includes('cancel')) mappedStatus = 'Cancelled';
        else if (raw.includes('transit') || raw.includes('ongoing')) mappedStatus = 'In Transit';
        else if (raw) mappedStatus = 'Handed Over to Courier';

        if (!mappedStatus) {
          return res.json({
            success: false,
            message: `Pathao returned no status for ${trackingId} — status unchanged`
          });
        }
        return res.json({
          success: true,
          status: mappedStatus,
          statusNote: `Pathao synced (${raw})`
        });
      }

      // RedX: single Access Token sent as Bearer token
      if (lower.includes('redx')) {
        if (!apiKey) {
          return res.json({
            success: false,
            message: 'RedX requires an Access Token — update status manually'
          });
        }
        const rxRes = await fetch(
          `https://openapi.redx.com.bd/v1.0.0-beta/parcel/track/${encodeURIComponent(trackingId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              Accept: 'application/json'
            },
            signal: controller.signal
          }
        );
        if (!rxRes.ok) {
          return res.json({
            success: false,
            message: 'RedX API unavailable or rejected Access Token — status unchanged'
          });
        }
        const rxData: any = await rxRes.json().catch(() => ({}));
        const trackingList = Array.isArray(rxData?.tracking) ? rxData.tracking : [];
        const latest = trackingList.length > 0 ? trackingList[trackingList.length - 1] : null;
        const raw = String(latest?.message_en || latest?.status || rxData?.status || '').toLowerCase();
        let mappedStatus: string | null = null;
        if (raw.includes('deliver')) mappedStatus = 'Delivered';
        else if (raw.includes('return')) mappedStatus = 'Returned';
        else if (raw.includes('cancel')) mappedStatus = 'Cancelled';
        else if (raw.includes('transit') || raw.includes('pickup') || raw.includes('hub')) mappedStatus = 'In Transit';
        else if (raw) mappedStatus = 'Handed Over to Courier';

        if (!mappedStatus) {
          return res.json({
            success: false,
            message: `RedX returned no status for ${trackingId} — status unchanged`
          });
        }
        return res.json({
          success: true,
          status: mappedStatus,
          statusNote: `RedX synced (${raw})`
        });
      }

      if (!apiKey) {
        return res.json({
          success: false,
          message: `No API key set for ${courierName} — update status manually`
        });
      }

      return res.json({
        success: false,
        message: `${courierName} live tracking is not configured — update status manually`
      });
    } catch {
      return res.status(500).json({
        success: false,
        message: 'Courier API unavailable — status unchanged'
      });
    } finally {
      clearTimeout(timeout);
    }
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
