import {
  buildLiveOgMeta,
  injectOgMetaIntoHtml,
  readAppHtmlTemplate
} from './_og-shared';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).send('Method not allowed');
  }

  const meta = await buildLiveOgMeta(req);
  const templateHtml = readAppHtmlTemplate();
  const renderedHtml = injectOgMetaIntoHtml(templateHtml, meta);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');

  if (req.method === 'HEAD') {
    return res.status(200).end();
  }

  return res.status(200).send(renderedHtml);
}
