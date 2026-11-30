import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function buildFallbackBengaliCaptions(title: string): string[] {
  const safeTitle = (title || 'আইটেমটি').trim();
  return [
    `এই ${safeTitle} কাঠের তৈরি আর ভেতরে ছোট ছোট বই সাজানো আছে। পড়ার টেবিলে রাখলে দেখতে ভালো লাগে।`,
    `ছোট বই আর হালকা আলো মিলিয়ে এই ${safeTitle} ঘরের কোণায় সাজিয়ে রাখার জন্য বেশ সুন্দর।`,
    `হাতে তৈরি এই ${safeTitle} বই ভালোবাসেন এমন যে কারো টেবিলে দারুণ মানিয়ে যায়।`
  ];
}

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

  // AI Caption Generation Endpoint returning 3 natural Bengali options (never mentions price, never fails)
  app.post('/api/generate-caption', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.slice(0, 200) : '';
    const details = typeof req.body?.details === 'string' ? req.body.details.slice(0, 1000) : '';
    const fallbackCaptions = buildFallbackBengaliCaptions(title);

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.json({ captions: fallbackCaptions, source: 'fallback' });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const prompt = `Write 3 different selling captions in Bengali for a handmade product in Bangladesh based on the user's input.
Product Title: ${title}
Details: ${details}

CRITICAL RULES FOR EACH CAPTION:
- Sound like a real everyday person chatting with a friend on Facebook, NOT AI, NOT a marketer.
- 2 to 3 short, simple sentences in plain everyday Bengali.
- Mention 1-2 concrete real details from the input (e.g. warm yellow lights, tiny books, small plant, wood colour).
- Conversational tone.
- ABSOLUTELY NO EMOJIS.
- ABSOLUTELY NO templated hype words like "একদম", "নিখুঁত", "ভীষণ সুন্দর", "অসাধারণ", "সেরা", "পারফেক্ট".
- ABSOLUTELY NO gift slogans ("প্রিয়জনকে উপহার দিন", "উপহার দেওয়ার সেরা চয়েস").
- ABSOLUTELY NO mention of price, MRP, discount, Taka, ৳, or any money amounts.
- Output exactly 3 options numbered 1., 2., 3. on separate lines.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt
      });

      const rawText = response.text?.trim() || '';
      let captions = rawText
        .split(/\n\s*\d+[\.\)]\s*/)
        .map((c) => c.replace(/^\d+[\.\)]\s*/, '').trim())
        .filter(Boolean);

      if (captions.length < 3) {
        captions = rawText
          .split('\n')
          .map((c) => c.replace(/^\d+[\.\)]\s*/, '').trim())
          .filter(Boolean)
          .slice(0, 3);
      }

      if (captions.length < 3) {
        captions = fallbackCaptions;
      }

      // Strip any accidental currency/price references
      captions = captions.map((c) =>
        c
          .replace(/[৳\d,০-৯]+\s*(টাকা|tk|bdt|taka)/gi, '')
          .replace(/৳\s*[\d,০-৯]+/g, '')
          .replace(/\s{2,}/g, ' ')
          .trim()
      );

      return res.json({ captions: captions.slice(0, 3), source: 'gemini' });
    } catch (error) {
      console.error('Gemini caption generation error, falling back:', error);
      return res.json({ captions: fallbackCaptions, source: 'fallback' });
    }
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
