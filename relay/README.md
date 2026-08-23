# Metricool CORS relay (free, 2 minutes)

CreativeOS runs entirely in your browser — there is no CreativeOS server.
Metricool's API doesn't allow direct browser calls (no CORS headers), so the
app needs a tiny relay you own. A free Cloudflare Worker is perfect: your
Metricool token passes through it per-request and is never stored.

## Option A — Cloudflare dashboard (no tools needed)

1. Sign in at https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Worker**.
2. Name it (e.g. `creativeos-relay`) → **Deploy**, then **Edit code**.
3. Delete the sample code, paste the contents of [`worker.js`](./worker.js), **Deploy**.
4. Copy the Worker URL (looks like `https://creativeos-relay.<you>.workers.dev`).
5. In CreativeOS → **Settings → Connections**, paste it into **CORS Relay URL**.

## Option B — Wrangler CLI

```bash
cd relay
npx wrangler deploy
```

## Recommended hardening

In the Worker's **Settings → Variables**, add `ALLOWED_ORIGIN` =
`https://soldiomai.github.io` (or wherever you host CreativeOS). The relay
will then refuse requests from any other website.

## What it does

- Forwards `GET/POST … /api/*` → `https://app.metricool.com/api/*`
- Adds the CORS headers browsers require
- Forwards only `Content-Type` and `X-Mc-Auth` headers — nothing logged, nothing stored

## Metricool requirements

- Metricool **Advanced** plan (their API tier)
- Token: Metricool → Settings → **API** → copy token
- User ID: shown on the same API page
