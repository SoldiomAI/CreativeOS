// CreativeOS → Metricool CORS relay (Cloudflare Worker).
// Metricool's API doesn't send CORS headers, so browsers can't call it
// directly from a static app. This tiny Worker forwards /api/* to
// app.metricool.com and adds CORS. Your token only passes through per
// request — nothing is stored or logged.
//
// Deploy: see relay/README.md (dashboard paste or `wrangler deploy`).
// Optional hardening: set an ALLOWED_ORIGIN env var (e.g.
// "https://soldiomai.github.io") to refuse other websites.

export default {
  async fetch(request, env) {
    const allowed = env.ALLOWED_ORIGIN || '*';
    const origin = request.headers.get('Origin') || '';
    const corsOrigin = allowed === '*' ? '*' : origin === allowed ? origin : '';
    const cors = {
      'Access-Control-Allow-Origin': corsOrigin || 'null',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Mc-Auth',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    if (!corsOrigin) {
      return new Response('Origin not allowed', { status: 403, headers: cors });
    }

    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return new Response('CreativeOS Metricool relay is running. Use /api/*.', {
        status: url.pathname === '/' ? 200 : 404,
        headers: cors,
      });
    }

    const upstream = await fetch(`https://app.metricool.com${url.pathname}${url.search}`, {
      method: request.method,
      headers: {
        'Content-Type': request.headers.get('Content-Type') || 'application/json',
        'X-Mc-Auth': request.headers.get('X-Mc-Auth') || '',
      },
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.text(),
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        ...cors,
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
      },
    });
  },
};
