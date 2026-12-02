import { GoogleGenAI } from '@google/genai';

const CREATIVE_ANGLES = [
  'Start by describing how the item looks up close on a desk or corner shelf, using warm everyday speech.',
  'Start from a relatable everyday moment at home (studying, reading, or unwinding in the evening) where this item fits naturally.',
  'Focus first on the handmade feel, materials, and neat small details mentioned in the product description.',
  'Write as if casually telling a friend about something charming you just placed in your room.',
  'Start with the calm atmosphere this piece brings to a quiet corner or study table.',
  'Focus on why people who enjoy neat, thoughtful handmade decor like keeping this around.',
  'Start by highlighting one specific detail from the product description and build a natural short story around it.',
  'Write in a relaxed, understated conversational tone — short grounded observations about look, feel, and placement.'
];

export function stripPriceReferences(text: string): string {
  return String(text || '')
    .replace(/[৳]\s*[\d,০-৯]+(?:\.[\d০-৯]+)?/g, '')
    .replace(/[\d,০-৯]+(?:\.[\d০-৯]+)?\s*(?:টাকা|টাকার|tk|bdt|taka)/gi, '')
    .replace(/(?:দাম|মূল্য|price|mrp|discount|ডিসকাউন্ট)\s*[:：\-]?\s*[৳]?[\d,০-৯]*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([।,.!?])/g, '$1')
    .trim();
}

function normalizeForCompare(text: string): string {
  return stripPriceReferences(text).replace(/\s+/g, ' ').trim().toLowerCase();
}

function extractDetailSnippets(details: string): string[] {
  const cleaned = stripPriceReferences(details || '');
  if (!cleaned) return [];
  return cleaned
    .split(/[\n।.!?;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4)
    .slice(0, 4);
}

function buildFallbackCaptionPool(title: string, details: string): string[][] {
  const safeTitle = stripPriceReferences(title || 'হাতে তৈরি আইটেমটি') || 'হাতে তৈরি আইটেমটি';
  const snippets = extractDetailSnippets(details);
  const d1 = snippets[0] ? snippets[0].slice(0, 90) : '';
  const d2 = snippets[1] ? snippets[1].slice(0, 90) : d1;
  const detailSentenceA = d1
    ? `এর ভেতর ${d1}—এই অংশটাই চোখে পড়ে বেশি।`
    : `হাতের কাজের সূক্ষ্ম ফিনিশিংটা কাছ থেকে দেখলে বেশ ভালো লাগে।`;
  const detailSentenceB = d2
    ? `সাথে ${d2} থাকার কারণে দেখতে আরও গোছানো লাগে।`
    : `খুব বাড়তি কিছু না, ছিমছাম ডিজাইনটাই এর মূল আকর্ষণ।`;
  const detailSentenceC = d1
    ? `বিশেষ করে ${d1} দিকটা অনেকেই পছন্দ করেন।`
    : `প্রতিটি অংশ সময় নিয়ে যত্ন করে বানানো হয়েছে।`;

  return [
    [
      `এই ${safeTitle} পড়ার টেবিল কিংবা বুকশেলফের এক কোণায় রাখলে জায়গাটা বেশ গুছিয়ে থাকে। ${detailSentenceA} হাতে বানানো বলে কাছ থেকে দেখলে কাজের যত্নটা সহজেই বোঝা যায়। ঘরে বসে কাজ বা পড়াশোনার সময় সামনে থাকলে মনটাও শান্ত থাকে।`,
      `যারা ঘরে ছোটখাটো ছিমছাম জিনিস সাজিয়ে রাখতে ভালোবাসেন, তাদের জন্য এই ${safeTitle} বেশ মানানসই। ${detailSentenceB} টেবিলের একপাশে বা জানালার ধারে রাখলে পুরো কোণাটাই অন্যরকম লাগে। প্রতিদিন চোখে পড়লে একটা নিরিবিলি ভালো লাগা তৈরি হয়।`,
      `সাধারণ শোপিসের চেয়ে একটু আলাদা কিছু খুঁজলে এই ${safeTitle} দেখে নিতে পারেন। ${detailSentenceC} ঘরের যেকোনো হালকা আলোয় এর রঙ আর গঠন সুন্দরভাবে ফুটে ওঠে। নিজের কাজের ডেস্কটা একটু গুছিয়ে নিতে চাইলে এটা সহজেই মানিয়ে যাবে।`
    ],
    [
      `সন্ধ্যার দিকে ঘরের আলো কমে এলে এই ${safeTitle} টেবিলের ওপর বেশ চমৎকার একটা আবহ তৈরি করে। ${detailSentenceA} খুব বেশি জায়গা নেয় না, তাই ছোট ডেস্ক বা সাইড টেবিলেও আরামে বসানো যায়। হাতে তৈরি জিনিসের যে নিজস্ব উষ্ণতা থাকে, সেটা এতে স্পষ্ট।`,
      `পড়াশোনা বা অফিসের কাজের টেবিলটা যদি একটু প্রাণবন্ত করতে চান, এই ${safeTitle} রাখতে পারেন। ${detailSentenceB} দীর্ঘ সময় স্ক্রিনের দিকে তাকিয়ে থাকার পর পাশে এমন গোছানো একটা জিনিস থাকলে চোখে আরাম লাগে। নিজের রুচিমতো কর্নার সাজানোর জন্য ভালো একটি সংযোজন।`,
      `খুব জাঁকজমক না করে ঘরের কোণাটা সাজাতে চাইলে এই ${safeTitle} বেশ কাজে দেয়। ${detailSentenceC} কাঠ ও হাতের কাজের স্বাভাবিক টেক্সচারটা একেবারে আলাদা একটা ভাব এনে দেয়। যারা মিনিমাল আর পরিপাটি সাজ পছন্দ করেন, তাদের ভালো লাগার কথা।`
    ],
    [
      `নিজের পড়ার ঘর বা বসার ঘরের শেলফে রাখার মতো ছিমছাম একটি কাজ হলো এই ${safeTitle}। ${detailSentenceA} সময় নিয়ে হাতে বানানো হওয়ায় প্রতিটি কোণা বেশ পরিষ্কার আর গোছানো। একবার জায়গামতো বসিয়ে দিলে ঘরের চেহারাটাই একটু বদলে যায়।`,
      `বইপড়া বা শান্ত সময় কাটানোর কোণাটা সাজাতে এই ${safeTitle} দারুণভাবে মানিয়ে যায়। ${detailSentenceB} খুব ভারী বা ঝামেলাপূর্ণ না হওয়ায় যখন খুশি জায়গা বদলে অন্য টেবিলেও রাখা যায়। নিত্যদিনের ব্যবহারের জায়গায় একটা স্নিগ্ধ ভাব এনে দেয়।`,
      `বন্ধুদের সাথে আড্ডার সময় বা অতিথি এলে শেলফের ওপর রাখা এই ${safeTitle} সহজেই সবার নজর কাড়ে। ${detailSentenceC} বাড়তি চাকচিক্য ছাড়াই এর সহজ-সরল গড়নটাই দেখতে বেশি ভালো লাগে। ঘরের সাজগোজে ব্যক্তিগত ছোঁয়া রাখতে চাইলে এটি দেখতে পারেন।`
    ],
    [
      `দিনের শেষে নিজের রুমে ফিরে টেবিলের ওপর এই ${safeTitle} চোখে পড়লে বেশ স্বস্তি লাগে। ${detailSentenceA} ছোট জায়গার মধ্যেও নিজেকে সুন্দরভাবে তুলে ধরতে পারে। যারা হাতের কাজের নিখুঁত সময় আর শ্রমটা বোঝেন, তাদের পছন্দ হবে।`,
      `কাজের ডেস্কে ল্যাপটপ আর নোটবুকের পাশে এই ${safeTitle} রাখলে টেবিলটা আর ফাঁকা মনে হয় না। ${detailSentenceB} খুব শান্ত একটা রঙ আর গড়ন থাকায় যেকোনো দেয়ালের রঙের সাথেই সহজে মিশে যায়। প্রতিদিনকার রুটিনে ছোট্ট একটা ভালো লাগা যোগ করে।`,
      `ছোট্ট একটি কোণাকে নিজের মতো করে সাজাতে চাইলে এই ${safeTitle} দিয়ে শুরু করতে পারেন। ${detailSentenceC} দূর থেকে যেমন গুছানো লাগে, কাছে গিয়ে দেখলেও কাজের খুঁটিনাটি ভালো লাগে। নিজের রুমটা একটু আলাদা রাখতে চাইলে এটা বেশ মানায়।`
    ],
    [
      `যেকোনো বুকশেলফ বা সাইড টেবিলের ফাঁকা জায়গাটা পূর্ণ করতে এই ${safeTitle} বেশ কার্যকর। ${detailSentenceA} তৈরি করার সময় ছোট ছোট অংশে যত্ন নেওয়া হয়েছে বলে দেখতে বেশ পরিচ্ছন্ন লাগে। হালকা আলো বা দিনের আলো—দুভাবেই দেখতে ভালো দেখায়।`,
      `রুমের সাজটা যারা খুব সরল অথচ রুচিশীল রাখতে চান, তারা এই ${safeTitle} টেবিলে রেখে দেখতে পারেন। ${detailSentenceB} কোনো বাড়াবাড়ি নেই, তবুও চোখ আটকে যাওয়ার মতো একটা শান্ত সৌন্দর্য আছে। পড়াশোনা বা কাজের ফাঁকে পাশে থাকলে ভালো অনুভূতি দেয়।`,
      `হাতে বানানো জিনিসের মজা হলো, প্রতিটি পিসেই আলাদা একটা আন্তরিকতা থাকে—এই ${safeTitle} তারই উদাহরণ। ${detailSentenceC} বেডসাইড টেবিল হোক বা স্টাডি ডেস্ক, যেকোনো জায়গাতেই সহজে মানিয়ে নেয়। বিস্তারিত জানতে চাইলে ইনবক্সে নক করতে পারেন।`
    ],
    [
      `সকালের নরম রোদে কিংবা রাতের টেবিল ল্যাম্পের পাশে এই ${safeTitle} দেখতে বেশ স্নিগ্ধ লাগে। ${detailSentenceA} খুব গুছানো আকার হওয়ায় ছোট ঘরেও জায়গার কোনো সমস্যা হয় না। নিজের পছন্দের জিনিসপত্রের পাশে রাখলে পুরো জায়গাটা আরও আপন মনে হয়।`,
      `একঘেয়ে টেবিল সাজাতে একটু ভিন্নতা আনতে চাইলে এই ${safeTitle} ভালো একটি অপশন হতে পারে। ${detailSentenceB} হাতে তৈরি কাঠামো আর পরিপাটি ফিনিশিংয়ের কারণে অনেকদিন ব্যবহার করলেও ভালো থাকে। শান্ত, পরিপাটি পরিবেশ ভালোবাসেন এমন সবারই মানাবে।`,
      `ঘরের দেয়ালঘেঁষা ছোট তাক বা পড়ার টেবিলের কোণায় এই ${safeTitle} রাখলে জায়গাটা প্রাণ পায়। ${detailSentenceC} অযথা জটিলতা ছাড়াই ছিমছাম একটা উপস্থিতি তৈরি করে। আগ্রহী হলে ইনবক্সে মেসেজ দিয়ে আরও জানতে পারেন।`
    ]
  ];
}

function selectVariedFallbackCaptions(
  title: string,
  details: string,
  attempt: number,
  previousCaptions: string[]
): string[] {
  const pool = buildFallbackCaptionPool(title, details);
  const prevSet = new Set(previousCaptions.map(normalizeForCompare));
  const safeAttempt = Number.isFinite(attempt) && attempt > 0 ? Math.floor(attempt) : 1;
  const startIndex = (safeAttempt - 1) % pool.length;

  // Prefer a full set that shares zero items with previousCaptions
  for (let offset = 0; offset < pool.length; offset++) {
    const idx = (startIndex + offset) % pool.length;
    const candidateSet = pool[idx].map(stripPriceReferences);
    const hasOverlap = candidateSet.some((c) => prevSet.has(normalizeForCompare(c)));
    if (!hasOverlap) {
      return candidateSet;
    }
  }

  // If the user regenerated past all 6 full sets, pick the rotated set that differs from the most recent 3
  const recentSet = new Set(previousCaptions.slice(-3).map(normalizeForCompare));
  for (let offset = 0; offset < pool.length; offset++) {
    const idx = (startIndex + offset) % pool.length;
    const candidateSet = pool[idx].map(stripPriceReferences);
    const hasRecentOverlap = candidateSet.some((c) => recentSet.has(normalizeForCompare(c)));
    if (!hasRecentOverlap) {
      return candidateSet;
    }
  }

  return pool[startIndex].map(stripPriceReferences);
}

function parseCaptionsFromModelText(rawText: string): string[] {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return [];

  let captions = trimmed
    .split(/\n\s*\d+[\.\)]\s*/)
    .map((c) => c.replace(/^\d+[\.\)]\s*/, '').trim())
    .filter(Boolean);

  if (captions.length < 3) {
    captions = trimmed
      .split(/\n{2,}/)
      .map((c) => c.replace(/^\d+[\.\)]\s*/, '').trim())
      .filter(Boolean);
  }

  if (captions.length < 3) {
    captions = trimmed
      .split('\n')
      .map((c) => c.replace(/^\d+[\.\)]\s*/, '').trim())
      .filter(Boolean);
  }

  return captions.map(stripPriceReferences).filter((c) => c.length >= 15);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const body =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body || '{}');
          } catch {
            return {};
          }
        })()
      : req.body || {};

  const title = typeof body?.title === 'string' ? body.title.slice(0, 200).trim() : '';
  const details = typeof body?.details === 'string' ? body.details.slice(0, 1000).trim() : '';
  const attempt =
    typeof body?.attempt === 'number' && Number.isFinite(body.attempt) && body.attempt > 0
      ? Math.floor(body.attempt)
      : 1;
  const nonce = typeof body?.nonce === 'string' ? body.nonce.slice(0, 64) : String(Date.now());
  const previousCaptions: string[] = Array.isArray(body?.previousCaptions)
    ? body.previousCaptions
        .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x: string) => x.trim().slice(0, 500))
        .slice(-12)
    : [];

  const fallbackCaptions = selectVariedFallbackCaptions(title, details, attempt, previousCaptions);

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      return res.json({
        captions: fallbackCaptions,
        source: 'fallback',
        attempt
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const prevNormSet = new Set(previousCaptions.map(normalizeForCompare));
    const seed = Math.floor(Math.random() * 2147483640) + 1;
    const angle = CREATIVE_ANGLES[(attempt - 1 + (seed % CREATIVE_ANGLES.length)) % CREATIVE_ANGLES.length];

    const avoidanceBlock =
      previousCaptions.length > 0
        ? `\nPREVIOUSLY SHOWN CAPTIONS (STRICTLY DO NOT REPEAT, COPY, OR REUSE OPENING PHRASES FROM THESE):\n${previousCaptions
            .slice(-6)
            .map((c, idx) => `${idx + 1}. ${c}`)
            .join('\n')}\nYou MUST write 3 brand-new captions with completely fresh opening sentences, different wording, and a different angle from the ones above.`
        : '';

    const prompt = `Write 3 completely different, well-crafted selling captions in Bengali for a handmade product in Bangladesh based ONLY on the product info below.
Product Title: ${title}
Details: ${details}
Variation request: #${attempt} (${nonce})
Creative angle to emphasize this time: ${angle}${avoidanceBlock}

CRITICAL RULES FOR EACH CAPTION:
- Sound like a real everyday person chatting naturally on Facebook, NOT AI, NOT a pushy marketer.
- Write 3 to 4 natural, well-paced sentences in plain everyday Bengali (substantial and helpful, not just one tiny line).
- Mention concrete real details ONLY from the Product Title and Details above (never invent features that are not in the input).
- Conversational, warm, realistic tone.
- ABSOLUTELY NO EMOJIS.
- ABSOLUTELY NO templated hype words like "একদম", "নিখুঁত", "ভীষণ সুন্দর", "অসাধারণ", "সেরা", "পারফেক্ট".
- ABSOLUTELY NO gift slogans ("প্রিয়জনকে উপহার দিন", "উপহার দেওয়ার সেরা চয়েস").
- ABSOLUTELY NO mention of price, MRP, discount, Taka, ৳, or any money amounts.
- Output ONLY the 3 captions numbered 1., 2., 3. on separate lines, with no intro or outro text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        seed
      }
    });

    let captions = parseCaptionsFromModelText(response.text || '');

    // Remove any duplicate of a previously shown caption
    const seenInBatch = new Set<string>();
    captions = captions.filter((c) => {
      const norm = normalizeForCompare(c);
      if (!norm || prevNormSet.has(norm) || seenInBatch.has(norm)) return false;
      seenInBatch.add(norm);
      return true;
    });

    // If model somehow repeated or returned fewer than 3 unique new captions, top up with fresh non-repeating options
    if (captions.length < 3) {
      for (const fb of fallbackCaptions) {
        const norm = normalizeForCompare(fb);
        if (!prevNormSet.has(norm) && !seenInBatch.has(norm)) {
          captions.push(fb);
          seenInBatch.add(norm);
        }
        if (captions.length >= 3) break;
      }
    }

    if (captions.length === 0) {
      captions = fallbackCaptions;
    }

    return res.json({
      captions: captions.slice(0, 3),
      source: 'gemini',
      attempt,
      seed
    });
  } catch (error) {
    console.error('Gemini caption generation error, falling back:', error);
    return res.json({
      captions: fallbackCaptions,
      source: 'fallback',
      attempt
    });
  }
}
