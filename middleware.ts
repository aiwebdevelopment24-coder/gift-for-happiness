const CRAWLER_USER_AGENT_REGEX =
  /(facebookexternalhit|Facebot|Twitterbot|WhatsApp|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterest|Applebot|Googlebot|bingbot|SkypeUriPreview|Embedly|vkShare|W3C_Validator|Iframely|crawler|bot)/i;

export const config = {
  matcher: [
    '/',
    '/((?!api/|assets/|favicon\\.svg|apple-touch-icon\\.svg|.*\\.[a-zA-Z0-9]{1,8}$).*)'
  ]
};

export default function middleware(request: Request): Response {
  const url = new URL(request.url);
  const pathname = url.pathname || '/';

  // Never rewrite API endpoints, Vite/static assets, or files with extensions
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/assets/') ||
    pathname === '/favicon.svg' ||
    pathname === '/apple-touch-icon.svg' ||
    /\/[^/]+\.[a-zA-Z0-9]{1,8}$/.test(pathname)
  ) {
    return new Response(null, {
      headers: {
        'x-middleware-next': '1'
      }
    });
  }

  const userAgent = request.headers.get('user-agent') || '';
  if (CRAWLER_USER_AGENT_REGEX.test(userAgent)) {
    const ogUrl = new URL('/api/og', request.url);
    ogUrl.searchParams.set('path', `${pathname}${url.search}` || '/');
    return new Response(null, {
      headers: {
        'x-middleware-rewrite': ogUrl.toString()
      }
    });
  }

  return new Response(null, {
    headers: {
      'x-middleware-next': '1'
    }
  });
}
