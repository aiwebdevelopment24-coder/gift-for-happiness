export function buildLocalBengaliCaptions(title: string, details?: string): string[] {
  const safeTitle = (title || 'আইটেমটি').trim();
  const detailHint = (details || '').trim();
  const detailLine = detailHint ? ` সাথে ${detailHint.slice(0, 60)} থাকছে।` : '';
  return [
    `এই ${safeTitle} কাঠের তৈরি আর ভেতরে ছোট ছোট বই সাজানো আছে।${detailLine} পড়ার টেবিলে রাখলে দেখতে ভালো লাগে।`,
    `ছোট বই আর হালকা আলো মিলিয়ে এই ${safeTitle} ঘরের কোণায় সাজিয়ে রাখার জন্য বেশ সুন্দর।`,
    `হাতে তৈরি এই ${safeTitle} বই ভালোবাসেন এমন যে কারো টেবিলে দারুণ মানিয়ে যায়।`
  ];
}

export async function generateBengaliCaptions(title: string, details: string): Promise<string[]> {
  try {
    const res = await fetch('/api/generate-caption', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, details })
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.captions) && data.captions.length > 0) {
        return data.captions.slice(0, 3).map((c: string) =>
          String(c || '')
            .replace(/[৳\d,০-৯]+\s*(টাকা|tk|bdt|taka)/gi, '')
            .replace(/৳\s*[\d,০-৯]+/g, '')
            .trim()
        );
      }
    }
  } catch {
    // Fallback below ensures caption generation never stops
  }
  return buildLocalBengaliCaptions(title, details);
}
