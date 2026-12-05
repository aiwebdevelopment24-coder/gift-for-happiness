import fs from 'fs';
import path from 'path';
import {
  fetchLiveSiteSettings,
  isSafeHttpUrl,
  parseDataImageUri
} from './_og-shared';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).send('Method not allowed');
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const settings = await fetchLiveSiteSettings();
  const parsedData = parseDataImageUri(settings.logo);

  if (parsedData) {
    res.setHeader('Content-Type', parsedData.mimeType);
    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).send(parsedData.buffer);
  }

  const httpUrl = isSafeHttpUrl(settings.logo);
  if (httpUrl) {
    return res.redirect(302, httpUrl);
  }

  if (settings.logo.startsWith('/') && !settings.logo.startsWith('//')) {
    return res.redirect(302, settings.logo);
  }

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

  return res.redirect(302, '/favicon.svg?v=3');
}
