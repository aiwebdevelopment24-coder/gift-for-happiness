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

  // Courier Tracking status endpoint (uses manual status unless courier API key is configured by admin)
  app.post('/api/track-courier', async (req, res) => {
    try {
      const courierName = typeof req.body?.courierName === 'string' ? req.body.courierName.trim() : 'Courier';
      const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      const trackingId = typeof req.body?.trackingId === 'string' ? req.body.trackingId.trim() : '';

      if (!apiKey) {
        return res.json({
          success: false,
          message: `No API key set for ${courierName} — update status manually`
        });
      }

      return res.json({
        success: false,
        message: `${courierName} live courier backend integration is pending — tracking ID ${trackingId || 'N/A'} saved; update status manually`
      });
    } catch {
      return res.status(500).json({
        success: false,
        message: 'Courier API unavailable — status unchanged'
      });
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
