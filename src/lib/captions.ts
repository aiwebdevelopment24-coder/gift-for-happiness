export interface GenerateCaptionOptions {
  attempt?: number;
  previousCaptions?: string[];
}

function stripPriceReferences(text: string): string {
  return String(text || '')
    .replace(/[৳]\s*[\d,০-৯]+(?:\.[\d০-৯]+)?/g, '')
    .replace(/[\d,০-৯]+(?:\.[\d০-৯]+)?\s*(?:টাকা|টাকার|tk|bdt|taka)/gi, '')
    .replace(/(?:দাম|মূল্য|price|mrp|discount|ডিসকাউন্ট)\s*[:：\-]?\s*[৳]?[\d,০-৯]*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([।,.!?])/g, '$1')
    .trim();
}

function normalizeCaption(text: string): string {
  return stripPriceReferences(text).replace(/\s+/g, ' ').trim().toLowerCase();
}

function extractSnippets(details?: string): string[] {
  const cleaned = stripPriceReferences(details || '');
  if (!cleaned) return [];
  return cleaned
    .split(/[\n।.!?;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4)
    .slice(0, 3);
}

export function buildLocalBengaliCaptions(
  title: string,
  details?: string,
  options?: GenerateCaptionOptions
): string[] {
  const safeTitle = stripPriceReferences(title || 'হাতে তৈরি আইটেমটি') || 'হাতে তৈরি আইটেমটি';
  const snippets = extractSnippets(details);
  const d1 = snippets[0] ? snippets[0].slice(0, 90) : '';
  const d2 = snippets[1] ? snippets[1].slice(0, 90) : d1;
  const detailA = d1
    ? `এর ভেতর ${d1}—এই অংশটাই চোখে পড়ে বেশি।`
    : `হাতের কাজের সূক্ষ্ম ফিনিশিংটা কাছ থেকে দেখলে বেশ ভালো লাগে।`;
  const detailB = d2
    ? `সাথে ${d2} থাকার কারণে দেখতে আরও গোছানো লাগে।`
    : `খুব বাড়তি কিছু না, ছিমছাম ডিজাইনটাই এর মূল আকর্ষণ।`;
  const detailC = d1
    ? `বিশেষ করে ${d1} দিকটা অনেকেই পছন্দ করেন।`
    : `প্রতিটি অংশ সময় নিয়ে যত্ন করে বানানো হয়েছে।`;

  const sets: string[][] = [
    [
      `এই ${safeTitle} পড়ার টেবিল কিংবা বুকশেলফের এক কোণায় রাখলে জায়গাটা বেশ গুছিয়ে থাকে। ${detailA} হাতে বানানো বলে কাছ থেকে দেখলে কাজের যত্নটা সহজেই বোঝা যায়। ঘরে বসে কাজ বা পড়াশোনার সময় সামনে থাকলে মনটাও শান্ত থাকে।`,
      `যারা ঘরে ছোটখাটো ছিমছাম জিনিস সাজিয়ে রাখতে ভালোবাসেন, তাদের জন্য এই ${safeTitle} বেশ মানানসই। ${detailB} টেবিলের একপাশে বা জানালার ধারে রাখলে পুরো কোণাটাই অন্যরকম লাগে। প্রতিদিন চোখে পড়লে একটা নিরিবিলি ভালো লাগা তৈরি হয়।`,
      `সাধারণ শোপিসের চেয়ে একটু আলাদা কিছু খুঁজলে এই ${safeTitle} দেখে নিতে পারেন। ${detailC} ঘরের যেকোনো হালকা আলোয় এর রঙ আর গঠন সুন্দরভাবে ফুটে ওঠে। নিজের কাজের ডেস্কটা একটু গুছিয়ে নিতে চাইলে এটা সহজেই মানিয়ে যাবে।`
    ],
    [
      `সন্ধ্যার দিকে ঘরের আলো কমে এলে এই ${safeTitle} টেবিলের ওপর বেশ চমৎকার একটা আবহ তৈরি করে। ${detailA} খুব বেশি জায়গা নেয় না, তাই ছোট ডেস্ক বা সাইড টেবিলেও আরামে বসানো যায়। হাতে তৈরি জিনিসের যে নিজস্ব উষ্ণতা থাকে, সেটা এতে স্পষ্ট।`,
      `পড়াশোনা বা অফিসের কাজের টেবিলটা যদি একটু প্রাণবন্ত করতে চান, এই ${safeTitle} রাখতে পারেন। ${detailB} দীর্ঘ সময় স্ক্রিনের দিকে তাকিয়ে থাকার পর পাশে এমন গোছানো একটা জিনিস থাকলে চোখে আরাম লাগে। নিজের রুচিমতো কর্নার সাজানোর জন্য ভালো একটি সংযোজন।`,
      `খুব জাঁকজমক না করে ঘরের কোণাটা সাজাতে চাইলে এই ${safeTitle} বেশ কাজে দেয়। ${detailC} কাঠ ও হাতের কাজের স্বাভাবিক টেক্সচারটা একেবারে আলাদা একটা ভাব এনে দেয়। যারা মিনিমাল আর পরিপাটি সাজ পছন্দ করেন, তাদের ভালো লাগার কথা।`
    ],
    [
      `নিজের পড়ার ঘর বা বসার ঘরের শেলফে রাখার মতো ছিমছাম একটি কাজ হলো এই ${safeTitle}। ${detailA} সময় নিয়ে হাতে বানানো হওয়ায় প্রতিটি কোণা বেশ পরিষ্কার আর গোছানো। একবার জায়গামতো বসিয়ে দিলে ঘরের চেহারাটাই একটু বদলে যায়।`,
      `বইপড়া বা শান্ত সময় কাটানোর কোণাটা সাজাতে এই ${safeTitle} দারুণভাবে মানিয়ে যায়। ${detailB} খুব ভারী বা ঝামেলাপূর্ণ না হওয়ায় যখন খুশি জায়গা বদলে অন্য টেবিলেও রাখা যায়। নিত্যদিনের ব্যবহারের জায়গায় একটা স্নিগ্ধ ভাব এনে দেয়।`,
      `বন্ধুদের সাথে আড্ডার সময় বা অতিথি এলে শেলফের ওপর রাখা এই ${safeTitle} সহজেই সবার নজর কাড়ে। ${detailC} বাড়তি চাকচিক্য ছাড়াই এর সহজ-সরল গড়নটাই দেখতে বেশি ভালো লাগে। ঘরের সাজগোজে ব্যক্তিগত ছোঁয়া রাখতে চাইলে এটি দেখতে পারেন।`
    ],
    [
      `দিনের শেষে নিজের রুমে ফিরে টেবিলের ওপর এই ${safeTitle} চোখে পড়লে বেশ স্বস্তি লাগে। ${detailA} ছোট জায়গার মধ্যেও নিজেকে সুন্দরভাবে তুলে ধরতে পারে। যারা হাতের কাজের নিখুঁত সময় আর শ্রমটা বোঝেন, তাদের পছন্দ হবে।`,
      `কাজের ডেস্কে ল্যাপটপ আর নোটবুকের পাশে এই ${safeTitle} রাখলে টেবিলটা আর ফাঁকা মনে হয় না। ${detailB} খুব শান্ত একটা রঙ আর গড়ন থাকায় যেকোনো দেয়ালের রঙের সাথেই সহজে মিশে যায়। প্রতিদিনকার রুটিনে ছোট্ট একটা ভালো লাগা যোগ করে।`,
      `ছোট্ট একটি কোণাকে নিজের মতো করে সাজাতে চাইলে এই ${safeTitle} দিয়ে শুরু করতে পারেন। ${detailC} দূর থেকে যেমন গুছানো লাগে, কাছে গিয়ে দেখলেও কাজের খুঁটিনাটি ভালো লাগে। নিজের রুমটা একটু আলাদা রাখতে চাইলে এটা বেশ মানায়।`
    ],
    [
      `যেকোনো বুকশেলফ বা সাইড টেবিলের ফাঁকা জায়গাটা পূর্ণ করতে এই ${safeTitle} বেশ কার্যকর। ${detailA} তৈরি করার সময় ছোট ছোট অংশে যত্ন নেওয়া হয়েছে বলে দেখতে বেশ পরিচ্ছন্ন লাগে। হালকা আলো বা দিনের আলো—দুভাবেই দেখতে ভালো দেখায়।`,
      `রুমের সাজটা যারা খুব সরল অথচ রুচিশীল রাখতে চান, তারা এই ${safeTitle} টেবিলে রেখে দেখতে পারেন। ${detailB} কোনো বাড়াবাড়ি নেই, তবুও চোখ আটকে যাওয়ার মতো একটা শান্ত সৌন্দর্য আছে। পড়াশোনা বা কাজের ফাঁকে পাশে থাকলে ভালো অনুভূতি দেয়।`,
      `হাতে বানানো জিনিসের মজা হলো, প্রতিটি পিসেই আলাদা একটা আন্তরিকতা থাকে—এই ${safeTitle} তারই উদাহরণ। ${detailC} বেডসাইড টেবিল হোক বা স্টাডি ডেস্ক, যেকোনো জায়গাতেই সহজে মানিয়ে নেয়। বিস্তারিত জানতে চাইলে ইনবক্সে নক করতে পারেন।`
    ],
    [
      `সকালের নরম রোদে কিংবা রাতের টেবিল ল্যাম্পের পাশে এই ${safeTitle} দেখতে বেশ স্নিগ্ধ লাগে। ${detailA} খুব গুছানো আকার হওয়ায় ছোট ঘরেও জায়গার কোনো সমস্যা হয় না। নিজের পছন্দের জিনিসপত্রের পাশে রাখলে পুরো জায়গাটা আরও আপন মনে হয়।`,
      `একঘেয়ে টেবিল সাজাতে একটু ভিন্নতা আনতে চাইলে এই ${safeTitle} ভালো একটি অপশন হতে পারে। ${detailB} হাতে তৈরি কাঠামো আর পরিপাটি ফিনিশিংয়ের কারণে অনেকদিন ব্যবহার করলেও ভালো থাকে। শান্ত, পরিপাটি পরিবেশ ভালোবাসেন এমন সবারই মানাবে।`,
      `ঘরের দেয়ালঘেঁষা ছোট তাক বা পড়ার টেবিলের কোণায় এই ${safeTitle} রাখলে জায়গাটা প্রাণ পায়। ${detailC} অযথা জটিলতা ছাড়াই ছিমছাম একটা উপস্থিতি তৈরি করে। আগ্রহী হলে ইনবক্সে মেসেজ দিয়ে আরও জানতে পারেন।`
    ]
  ];

  const attempt =
    typeof options?.attempt === 'number' && options.attempt > 0
      ? Math.floor(options.attempt)
      : 1;
  const previousCaptions = options?.previousCaptions || [];
  const prevSet = new Set(previousCaptions.map(normalizeCaption));
  const startIndex = (attempt - 1) % sets.length;

  for (let offset = 0; offset < sets.length; offset++) {
    const idx = (startIndex + offset) % sets.length;
    const candidate = sets[idx].map(stripPriceReferences);
    if (!candidate.some((c) => prevSet.has(normalizeCaption(c)))) {
      return candidate;
    }
  }

  const recentSet = new Set(previousCaptions.slice(-3).map(normalizeCaption));
  for (let offset = 0; offset < sets.length; offset++) {
    const idx = (startIndex + offset) % sets.length;
    const candidate = sets[idx].map(stripPriceReferences);
    if (!candidate.some((c) => recentSet.has(normalizeCaption(c)))) {
      return candidate;
    }
  }

  return sets[startIndex].map(stripPriceReferences);
}

export async function generateBengaliCaptions(
  title: string,
  details: string,
  options?: GenerateCaptionOptions
): Promise<string[]> {
  const attempt =
    typeof options?.attempt === 'number' && options.attempt > 0
      ? Math.floor(options.attempt)
      : 1;
  const previousCaptions = Array.isArray(options?.previousCaptions)
    ? options.previousCaptions.filter((c) => typeof c === 'string' && c.trim().length > 0)
    : [];
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    const res = await fetch('/api/generate-caption', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      },
      body: JSON.stringify({
        title,
        details,
        attempt,
        nonce,
        previousCaptions: previousCaptions.slice(-12)
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.captions) && data.captions.length > 0) {
        const cleaned: string[] = data.captions
          .slice(0, 3)
          .map((c: unknown) => stripPriceReferences(String(c || '')))
          .filter(Boolean);

        const recentSet = new Set(previousCaptions.slice(-3).map(normalizeCaption));
        const allSameAsRecent =
          cleaned.length > 0 &&
          recentSet.size > 0 &&
          cleaned.every((c: string) => recentSet.has(normalizeCaption(c)));

        if (cleaned.length > 0 && !allSameAsRecent) {
          return cleaned;
        }
      }
    }
  } catch {
    // Fallback below ensures caption generation never stops
  }

  return buildLocalBengaliCaptions(title, details, { attempt, previousCaptions });
}
