import fs from 'fs';
import path from 'path';

const DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([a-zA-Z0-9+/=\s]+)$/i;

const DEFAULT_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect x="2" y="2" width="60" height="60" rx="14" fill="#fffaf0"/>
  <rect x="5" y="5" width="54" height="54" rx="11" fill="none" stroke="#c9a227" stroke-width="2"/>
  <path d="M31 40 C22 33 15 27.5 15 20.5 C15 15 19.5 11 24.5 11 C28 11 30.5 13 31 15.5 C31.5 13 34 11 37.5 11 C42.5 11 47 15 47 20.5 C47 27.5 40 33 31 40 Z" fill="#ec4899" stroke="#be185d" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M24 42 h16 v12 a2 2 0 0 1 -2 2 H26 a2 2 0 0 1 -2 -2 Z" fill="#f97316"/>
  <path d="M24 42 h16 v4 H24 Z" fill="#0d9488"/>
  <rect x="30" y="42" width="4" height="14" fill="#0d9488"/>
  <path d="M32 42 c-4 -5 -9 -4 -9 -1 c0 2 4 3 9 1 Z" fill="#ec4899"/>
  <path d="M32 42 c4 -5 9 -4 9 -1 c0 2 -4 3 -9 1 Z" fill="#ec4899"/>
</svg>`;

function parseDataImageUri(
  rawLogo: string
): { mimeType: string; buffer: Buffer } | null {
  const trimmed = String(rawLogo || '').trim();
  const match = DATA_IMAGE_REGEX.exec(trimmed);
  if (!match) return null;

  const subtype = match[1].toLowerCase();
  const mimeType =
    subtype === 'svg+xml'
      ? 'image/svg+xml'
      : subtype === 'jpg'
        ? 'image/jpeg'
        : `image/${subtype}`;
  const cleanB64 = match[2].replace(/\s+/g, '');
  if (!cleanB64) return null;

  return {
    mimeType,
    buffer: Buffer.from(cleanB64, 'base64')
  };
}

function isSafeHttpUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // not a valid http(s) URL
  }
  return null;
}

async function fetchLiveLogoValue(): Promise<string> {
  try {
    const supabaseUrl = (
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      ''
    )
      .trim()
      .replace(/\/$/, '');
    const supabaseAnonKey = (
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ''
    ).trim();

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error(
        '[api/site-logo] Missing public Supabase env vars (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY); using favicon fallback'
      );
      return '';
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/site_settings?select=value&key=eq.logo&limit=1`,
        {
          method: 'GET',
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
            Accept: 'application/json',
            'Cache-Control': 'no-cache'
          },
          cache: 'no-store',
          signal: controller.signal
        }
      );

      if (!response.ok) {
        console.error(
          `[api/site-logo] Supabase site_settings HTTP ${response.status}; using favicon fallback`
        );
        return '';
      }

      const rows = (await response.json()) as Array<{ value?: string }>;
      if (!Array.isArray(rows) || rows.length === 0) {
        return '';
      }
      return typeof rows[0]?.value === 'string' ? rows[0].value.trim() : '';
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.error('[api/site-logo] Failed fetching logo from Supabase:', err);
    return '';
  }
}

function sendFaviconFallback(req: any, res: any) {
  const fallbackCandidates = [
    path.resolve(process.cwd(), 'public', 'favicon.svg'),
    path.resolve(process.cwd(), 'dist', 'favicon.svg')
  ];
  for (const fallbackPath of fallbackCandidates) {
    try {
      if (fs.existsSync(fallbackPath)) {
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        if (req.method === 'HEAD') {
          return res.status(200).end();
        }
        return res.status(200).send(fs.readFileSync(fallbackPath));
      }
    } catch {
      // try next fallback
    }
  }

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  if (req.method === 'HEAD') {
    return res.status(200).end();
  }
  return res.status(200).send(DEFAULT_FAVICON_SVG);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).send('Method not allowed');
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  try {
    const logo = await fetchLiveLogoValue();
    const parsedData = parseDataImageUri(logo);

    if (parsedData) {
      res.setHeader('Content-Type', parsedData.mimeType);
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return res.status(200).send(parsedData.buffer);
    }

    const httpUrl = isSafeHttpUrl(logo);
    if (httpUrl) {
      return res.redirect(302, httpUrl);
    }

    if (logo.startsWith('/') && !logo.startsWith('//')) {
      return res.redirect(302, logo);
    }

    return sendFaviconFallback(req, res);
  } catch (err) {
    console.error('[api/site-logo] Unexpected error, returning favicon fallback:', err);
    return sendFaviconFallback(req, res);
  }
}
