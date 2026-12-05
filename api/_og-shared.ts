import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface LiveSiteSettings {
  siteName: string;
  tagline: string;
  siteDescription: string;
  logo: string;
}

export interface ResolvedOgMeta {
  title: string;
  ogTitle: string;
  description: string;
  ogImage: string;
  ogUrl: string;
}

export const CRAWLER_USER_AGENT_REGEX =
  /(facebookexternalhit|Facebot|Twitterbot|WhatsApp|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterest|Applebot|Googlebot|bingbot|SkypeUriPreview|Embedly|vkShare|W3C_Validator|Iframely|crawler|bot)/i;

const DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([a-zA-Z0-9+/=\s]+)$/i;

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getHeaderValue(req: any, headerName: string): string {
  const headers = req?.headers || {};
  const direct = headers[headerName] ?? headers[headerName.toLowerCase()];
  if (Array.isArray(direct)) return String(direct[0] || '').trim();
  return String(direct || '').trim();
}

export function getRequestOrigin(req: any): string {
  const forwardedHostRaw = getHeaderValue(req, 'x-forwarded-host');
  const rawHost = (forwardedHostRaw || getHeaderValue(req, 'host')).split(',')[0].trim();

  const forwardedProtoRaw = getHeaderValue(req, 'x-forwarded-proto');
  let proto = forwardedProtoRaw.split(',')[0].trim().toLowerCase();
  if (proto !== 'http' && proto !== 'https') {
    if (req?.protocol === 'http' || req?.protocol === 'https') {
      proto = req.protocol;
    } else if (
      rawHost.startsWith('localhost') ||
      rawHost.startsWith('127.0.0.1') ||
      rawHost.startsWith('0.0.0.0')
    ) {
      proto = 'http';
    } else {
      proto = 'https';
    }
  }

  if (rawHost && SAFE_HOST_REGEX.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }

  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  return 'http://localhost:3000';
}

export function getRequestPath(req: any): string {
  const queryPath = req?.query?.path;
  let candidate = '';
  if (typeof queryPath === 'string' && queryPath.trim()) {
    candidate = queryPath.trim();
  } else {
    candidate = String(req?.originalUrl || req?.url || '/').trim();
  }

  try {
    const parsed = new URL(candidate, 'http://localhost');
    if (parsed.pathname === '/api/og' || parsed.pathname === '/index.html') {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}` || '/';
  } catch {
    return '/';
  }
}

export function parseDataImageUri(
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

export function isSafeHttpUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // not an absolute http(s) URL
  }
  return null;
}

export function resolveOgImageUrl(rawLogo: string, origin: string): string {
  const logo = String(rawLogo || '').trim();
  if (!logo) {
    return `${origin}/favicon.svg?v=3`;
  }

  if (DATA_IMAGE_REGEX.test(logo)) {
    const versionHash = crypto
      .createHash('sha256')
      .update(logo)
      .digest('hex')
      .slice(0, 10);
    return `${origin}/api/site-logo?v=${versionHash}`;
  }

  if (logo.startsWith('/') && !logo.startsWith('//')) {
    return `${origin}${logo}`;
  }

  const httpUrl = isSafeHttpUrl(logo);
  if (httpUrl) {
    return httpUrl;
  }

  return `${origin}/favicon.svg?v=3`;
}

export async function fetchLiveSiteSettings(): Promise<LiveSiteSettings> {
  const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      siteName: 'Gift For Happiness',
      tagline: '',
      siteDescription: '',
      logo: ''
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      `${supabaseUrl}/rest/v1/site_settings?select=key,value`,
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
      throw new Error(`Supabase site_settings HTTP ${response.status}`);
    }

    const rows = (await response.json()) as Array<{ key?: string; value?: string }>;
    const map = new Map<string, string>();
    for (const row of rows || []) {
      if (row && typeof row.key === 'string') {
        map.set(row.key, typeof row.value === 'string' ? row.value : '');
      }
    }

    const siteName = (map.get('site_name') || '').trim() || 'Gift For Happiness';
    const tagline = (map.get('tagline') || '').trim();
    const siteDescription = (map.get('site_description') || '').trim();
    const logo = (map.get('logo') || '').trim();

    return {
      siteName,
      tagline,
      siteDescription,
      logo
    };
  } catch {
    return {
      siteName: 'Gift For Happiness',
      tagline: '',
      siteDescription: '',
      logo: ''
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function buildLiveOgMeta(req: any): Promise<ResolvedOgMeta> {
  const settings = await fetchLiveSiteSettings();
  const origin = getRequestOrigin(req);
  const reqPath = getRequestPath(req);
  const ogUrl = `${origin}${reqPath === '/' ? '/' : reqPath}`;
  const ogImage = resolveOgImageUrl(settings.logo, origin);

  const title = settings.tagline
    ? `${settings.siteName} — ${settings.tagline}`
    : settings.siteName;
  const description = settings.siteDescription || settings.tagline || '';

  return {
    title,
    ogTitle: settings.siteName,
    description,
    ogImage,
    ogUrl
  };
}

function upsertMetaTag(
  html: string,
  attr: 'name' | 'property',
  key: string,
  value: string
): string {
  const escapedValue = escapeHtml(value);
  const newTag = `<meta ${attr}="${key}" content="${escapedValue}" />`;
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagRegex = new RegExp(
    `<meta\\b[^>]*\\b${attr}=["']${escapedKey}["'][^>]*\\/?>`,
    'i'
  );

  if (tagRegex.test(html)) {
    return html.replace(tagRegex, () => newTag);
  }

  return html.replace(/<\/head>/i, `    ${newTag}\n  </head>`);
}

export function injectOgMetaIntoHtml(
  html: string,
  meta: ResolvedOgMeta
): string {
  let result = html;
  const escapedTitle = escapeHtml(meta.title);

  if (/<title>[\s\S]*?<\/title>/i.test(result)) {
    result = result.replace(
      /<title>[\s\S]*?<\/title>/i,
      () => `<title>${escapedTitle}</title>`
    );
  } else {
    result = result.replace(/<\/head>/i, `    <title>${escapedTitle}</title>\n  </head>`);
  }

  result = upsertMetaTag(result, 'name', 'description', meta.description);
  result = upsertMetaTag(result, 'property', 'og:title', meta.ogTitle);
  result = upsertMetaTag(result, 'property', 'og:description', meta.description);
  result = upsertMetaTag(result, 'property', 'og:image', meta.ogImage);
  result = upsertMetaTag(result, 'property', 'og:url', meta.ogUrl);
  result = upsertMetaTag(result, 'property', 'og:type', 'website');
  result = upsertMetaTag(result, 'name', 'twitter:card', 'summary_large_image');
  result = upsertMetaTag(result, 'name', 'twitter:title', meta.ogTitle);
  result = upsertMetaTag(result, 'name', 'twitter:description', meta.description);
  result = upsertMetaTag(result, 'name', 'twitter:image', meta.ogImage);

  return result;
}

export function readAppHtmlTemplate(): string {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(process.cwd(), 'index.html')
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf-8');
      }
    } catch {
      // try next template
    }
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3" />
    <title>Gift For Happiness</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;
}
