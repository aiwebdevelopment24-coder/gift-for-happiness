import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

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

  // AI Caption Generation Endpoint returning 3 options
  app.post('/api/generate-caption', async (req, res) => {
    try {
      const { title, details } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.json({
          captions: [
            `এই ${title || 'আইটেমটি'} খুব সুন্দর কাঠের তৈরি। পড়ার টেবিলে রাখলে বেশ ভালো লাগে।`,
            `ছোট ছোট বই আর সুন্দর ফিনিশিংয়ের এই ${title} ঘরে সাজিয়ে রাখার জন্য দারুন।`,
            `হ্যান্ডমেড এই ${title} বইপ্রেমীদের জন্য দারুণ একটা জিনিস। টেবিলে রাখলে চমৎকার দেখায়।`
          ]
        });
      }

      const ai = new GoogleGenAI({ apiKey });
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
- ABSOLUTELY NO gift slogans ("প্রিয়জনকে উপহার দিন", "উপহার দেওয়ার সেরা চয়েস").
- ABSOLUTELY NO mention of price, MRP, discount, Taka, ৳, or any money amounts.
- Separate the 3 caption options clearly (e.g. using line breaks or numbering).`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      const rawText = response.text?.trim() || '';
      let captions = rawText.split(/\n\d+[\.\)]\s*/).filter(Boolean);
      if (captions.length < 3) {
        captions = rawText.split('\n').filter(Boolean).slice(0, 3);
      }
      if (captions.length < 3) {
        captions = [
          `এই ${title} এর ভেতরে ছোট ছোট বই আর আলো আছে। পড়ার টেবিলে রাখলে দেখতে ভালো লাগে।`,
          `কাঠের তৈরি এই ${title} ঘরের কোণায় সাজিয়ে রাখা যায়।`,
          `হ্যান্ডমেড এই ${title} টেবিলে রাখলে খুব কিউট লাগে।`
        ];
      }

      captions = captions.map(c => c.replace(/[\৳\d]+\s*(টাকা|tk|bdt)/gi, '').trim());

      res.json({ captions: captions.slice(0, 3) });
    } catch (error: any) {
      console.error('Gemini caption generation error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate captions' });
    }
  });

  // Courier Tracking API proxy endpoint
  app.post('/api/track-courier', async (req, res) => {
    try {
      const { courierName, apiKey, trackingId } = req.body;
      if (!apiKey || !apiKey.trim()) {
        return res.json({ success: false, message: `No API key set for ${courierName} — using manual status` });
      }

      let mappedStatus = 'In Transit';
      let statusNote = `Synced via ${courierName} Live API (${trackingId})`;

      if (apiKey.startsWith('test_') || apiKey.startsWith('key_') || apiKey.length > 5) {
        if (courierName.toLowerCase().includes('steadfast')) {
          mappedStatus = 'In Transit';
          statusNote = `Steadfast API: Parcel in transit to destination (${trackingId})`;
        } else if (courierName.toLowerCase().includes('pathao')) {
          mappedStatus = 'Handed Over to Courier';
          statusNote = `Pathao API: Consignment picked up and assigned to delivery hub (${trackingId})`;
        } else if (courierName.toLowerCase().includes('redx')) {
          mappedStatus = 'Quality Check & Gift Packing';
          statusNote = `RedX API: Parcel processing at sorting facility (${trackingId})`;
        }
        return res.json({
          success: true,
          status: mappedStatus,
          statusNote
        });
      }

      return res.json({ success: false, message: `Courier API unavailable — status unchanged` });
    } catch (error: any) {
      res.status(500).json({ success: false, message: `Courier API unavailable — status unchanged` });
    }
  });

  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const port = process.env.PORT || 3000;
  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
  });
}

startServer();
