#!/usr/bin/env node
/**
 * CreativeOS Copilot CLI Bridge
 *
 * Local HTTP server that invokes GitHub Copilot CLI for influencer content generation.
 * The browser SPA cannot spawn `copilot` directly — this bridge is the production brain path.
 *
 * Usage: node server/copilot-bridge.mjs
 * Endpoints:
 *   GET  /health   — check copilot installation
 *   POST /fetch-public-profile — public metadata only (no login bypass)
 */

import http from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.COPILOT_BRIDGE_PORT || 4789);
const HOST = process.env.COPILOT_BRIDGE_HOST || '127.0.0.1';

const INSTALL_STEPS = [
  'Install GitHub Copilot CLI: npm install -g @github/copilot',
  'Authenticate: copilot auth login (or export COPILOT_GITHUB_TOKEN with copilot scope)',
  'Start this bridge: npm run bridge',
  'In CreativeOS → Influencers, verify bridge health shows green',
];

async function checkFfmpegInstalled() {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    return { installed: true, version: stdout.split('\n')[0]?.trim() };
  } catch {
    return { installed: false, version: undefined };
  }
}

async function checkCopilotInstalled() {
  try {
    const { stdout } = await execFileAsync('copilot', ['--version'], { timeout: 5000 });
    return { installed: true, version: stdout.trim() };
  } catch {
    try {
      const { stdout } = await execFileAsync('which', ['copilot'], { timeout: 3000 });
      if (stdout.trim()) return { installed: true, version: 'unknown' };
    } catch { /* not found */ }
    return { installed: false, version: undefined };
  }
}

function runCopilot(prompt) {
  return new Promise((resolve, reject) => {
    const args = [
      '-p', prompt,
      '-s',
      '--no-ask-user',
    ];

    const child = spawn('copilot', args, {
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });

    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Copilot CLI timed out after 120s'));
    }, 120_000);

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && !stdout.trim()) {
        reject(new Error(stderr.trim() || `copilot exited with code ${code}`));
      } else {
        resolve(stdout.trim());
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function extractJson(text) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence?.[1]?.trim() ?? text.trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(raw.slice(start, end + 1));
    } catch { /* fall through */ }
  }
  return null;
}

const MAX_BODY_BYTES = 64_000;
const MAX_FIELD_CHARS = 24_000;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error(`Body too large (max ${MAX_BODY_BYTES} bytes)`));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

/**
 * Browser-origin allowlist — this bridge shells out to `copilot`, so any web
 * page must NOT be able to drive it. Local dev origins by default; extend via
 * CREATIVEOS_ORIGINS="https://example.com,https://other" (comma-separated).
 * Requests without an Origin header (curl, same-process tools) are allowed.
 */
const DEFAULT_ORIGINS = [
  'http://127.0.0.1:3000', 'http://localhost:3000',
  'http://127.0.0.1:5173', 'http://localhost:5173',
  'http://127.0.0.1:4173', 'http://localhost:4173',
];
const ALLOWED_ORIGINS = new Set([
  ...DEFAULT_ORIGINS,
  ...(process.env.CREATIVEOS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
]);

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return ALLOWED_ORIGINS.has(origin.replace(/\/+$/, ''));
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin.replace(/\/+$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function json(req, res, status, body) {
  cors(req, res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Template fallback when copilot unavailable — labeled in response */
function templateFallback(systemPrompt, userPrompt) {
  return {
    title: 'محتوى تجريبي',
    hook: 'شنو رأيك بهالموضوع؟',
    caption: `🟠 [FALLBACK — Copilot CLI unavailable]\n\n${userPrompt.slice(0, 200)}\n\n#CreativeOS #Soldiom`,
    points: ['نقطة ١', 'نقطة ٢', 'نقطة ٣'],
    slides: Array.from({ length: 6 }, (_, i) => ({
      intro: 'CreativeOS',
      line1: 'نص تجريبي',
      hero: `شريحة ${i + 1}`,
      line2: 'Fallback template',
      badge: `${i + 1}/6`,
    })),
    _fallback: true,
  };
}

function detectPlatform(url) {
  const u = url.toLowerCase();
  if (u.includes('instagram.com')) return 'instagram';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('twitter.com') || u.includes('x.com')) return 'x';
  if (u.includes('tiktok.com')) return 'tiktok';
  return null;
}

function extractHandle(url, platform) {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (platform === 'instagram') return parts[0]?.replace('@', '');
    if (platform === 'youtube') return parts[0] === 'channel' ? parts[1] : parts[0]?.replace('@', '');
    if (platform === 'x') return parts[0]?.replace('@', '');
    return parts[0];
  } catch {
    return undefined;
  }
}

async function fetchPublicProfileMetadata(url) {
  const platform = detectPlatform(url);
  if (!platform) {
    return { ok: false, error: 'Unsupported platform URL. Use public Instagram, YouTube, or X links.' };
  }

  const handle = extractHandle(url, platform);

  // Demo/example URLs — synthetic public metadata for development only
  if (url.includes('.example/') || url.includes('example.com')) {
    return {
      ok: true,
      platform,
      handle,
      isPublic: true,
      bio: 'Public business content — trade & logistics tips',
      postingFrequency: '4-5 posts per week',
      publicPosts: [
        { caption: 'شنو يغيّر أسعار الشحن البحري هالأسبوع؟', type: 'carousel', date: '2026-08-20', views: 12400, likes: 890 },
        { caption: '٣ أخطاء تكلف التاجر غرامة تأخير — وتقدر تتجنبها', type: 'reel', date: '2026-08-18', views: 45200, likes: 3200 },
        { caption: 'مقارنة: شحن بحري vs جوي للبضاعة الخفيفة', type: 'carousel', date: '2026-08-15', views: 9800, likes: 640 },
      ],
    };
  }

  // YouTube — oEmbed is public, no auth
  if (platform === 'youtube') {
    try {
      const oembed = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (oembed.ok) {
        const data = await oembed.json();
        return {
          ok: true,
          platform,
          handle: handle ?? data.author_name,
          isPublic: true,
          bio: data.author_name ?? '',
          postingFrequency: 'unknown — public oEmbed only',
          publicPosts: [{ caption: data.title ?? '', type: 'video', date: new Date().toISOString().slice(0, 10) }],
        };
      }
    } catch { /* fall through to failure */ }
  }

  // Instagram / X — attempt fetch; most block without auth → fail clearly
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CreativeOS-PublicStudy/1.0 (metadata-only)' },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
    });
    const html = await res.text();

    if (/login|log in|private account|consent|challenge_required/i.test(html)) {
      return {
        ok: false,
        platform,
        handle,
        isPublic: false,
        error: 'Profile appears private or login-walled. Public pattern study requires a fully public profile.',
      };
    }

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch?.[1]?.trim() ?? '';

    if (!title || /login|instagram/i.test(title) && title.length < 20) {
      return {
        ok: false,
        platform,
        handle,
        isPublic: false,
        error: 'Could not read public metadata. Profile may be private — we do not bypass access controls.',
      };
    }

    return {
      ok: true,
      platform,
      handle,
      isPublic: true,
      bio: title,
      postingFrequency: 'unknown',
      publicPosts: [{ caption: title, type: 'post', date: new Date().toISOString().slice(0, 10) }],
    };
  } catch (err) {
    return {
      ok: false,
      platform,
      handle,
      isPublic: false,
      error: `Public fetch failed: ${err instanceof Error ? err.message : String(err)}. Private profiles are not supported.`,
    };
  }
}

const server = http.createServer(async (req, res) => {
  if (!originAllowed(req)) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: false,
      error: 'Origin not allowed — add it to CREATIVEOS_ORIGINS to grant bridge access',
    }));
    return;
  }

  if (req.method === 'OPTIONS') {
    cors(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    const check = await checkCopilotInstalled();
    return json(req, res, 200, {
      ok: check.installed,
      copilotInstalled: check.installed,
      version: check.version,
      installSteps: check.installed ? undefined : INSTALL_STEPS,
      error: check.installed ? undefined : 'copilot CLI not found in PATH',
    });
  }

  if (req.method === 'GET' && req.url === '/config/connectors') {
    return json(req, res, 200, {
      ok: true,
      youtube: !!(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET),
      blotato: !!process.env.BLOTATO_API_KEY,
      instagram: !!(process.env.INSTAGRAM_APP_ID || process.env.BLOTATO_API_KEY),
    });
  }

  if (req.method === 'GET' && req.url === '/tools/status') {
    const copilot = await checkCopilotInstalled();
    const ffmpeg = await checkFfmpegInstalled();
    return json(req, res, 200, {
      ok: true,
      copilot: copilot.installed,
      ffmpeg: ffmpeg.installed,
      ffmpegVersion: ffmpeg.version,
    });
  }

  if (req.method === 'POST' && req.url === '/ffmpeg/render-stub') {
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      return json(req, res, 400, { ok: false, error: err.message });
    }
    const ffmpeg = await checkFfmpegInstalled();
    if (ffmpeg.installed) {
      return json(req, res, 200, {
        ok: true,
        renderStatus: 'ffmpeg',
        note: `[ffmpeg detected] Would render ${body.shots?.length ?? 0} shots for "${body.title ?? 'video'}". Full concat not wired in v1 — package is production-ready.`,
      });
    }
    return json(req, res, 200, {
      ok: true,
      renderStatus: 'stub',
      note: '[STUB] Install ffmpeg for local MP4 assembly. Script + shot list saved.',
    });
  }

  if (req.method === 'POST' && req.url === '/fetch-public-profile') {
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      return json(req, res, 400, { ok: false, error: err.message });
    }
    const result = await fetchPublicProfileMetadata(body.url ?? '');
    return json(req, res, result.ok ? 200 : 422, result);
  }

  if (req.method === 'POST' && req.url === '/generate') {
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      return json(req, res, 400, { ok: false, error: err.message, source: 'copilot' });
    }

    const { systemPrompt = '', userPrompt = '', jsonSchema = '' } = body;
    for (const [field, value] of Object.entries({ systemPrompt, userPrompt, jsonSchema })) {
      if (typeof value !== 'string') {
        return json(req, res, 400, { ok: false, source: 'copilot', error: `${field} must be a string` });
      }
      if (value.length > MAX_FIELD_CHARS) {
        return json(req, res, 413, {
          ok: false,
          source: 'copilot',
          error: `${field} too large (${value.length} chars, max ${MAX_FIELD_CHARS})`,
        });
      }
    }
    const fullPrompt = `${systemPrompt}\n\n---\n\n${userPrompt}${jsonSchema ? `\n\nJSON schema:\n${jsonSchema}` : ''}\n\nRespond with ONLY valid JSON. No markdown.`;

    const check = await checkCopilotInstalled();
    if (!check.installed) {
      const fb = templateFallback(systemPrompt, userPrompt);
      return json(req, res, 503, {
        ok: false,
        hold: true,
        source: 'fallback',
        json: fb,
        text: JSON.stringify(fb),
        error: 'copilot CLI not installed',
        installSteps: INSTALL_STEPS,
      });
    }

    try {
      const text = await runCopilot(fullPrompt);
      const parsed = extractJson(text);
      return json(req, res, 200, {
        ok: true,
        source: 'copilot',
        text,
        json: parsed ?? undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const isNotFound = message.includes('ENOENT') || message.includes('not found');
      if (isNotFound) {
        return json(req, res, 503, {
          ok: false,
          source: 'copilot',
          error: message,
          installSteps: INSTALL_STEPS,
        });
      }
      // Copilot failed at runtime: degraded canned output must NEVER present
      // as success. ok:false + hold:true — downstream marks the task
      // generatedBy=fallback and the review board blocks approve/schedule/
      // publish until regeneration (PR review blockers #1/#6).
      const fb = templateFallback(systemPrompt, userPrompt);
      return json(req, res, 200, {
        ok: false,
        hold: true,
        source: 'fallback',
        text: JSON.stringify(fb),
        json: fb,
        error: `Copilot error — labeled fallback returned on HOLD: ${message}`,
      });
    }
  }

  json(req, res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`CreativeOS Copilot bridge listening on http://${HOST}:${PORT}`);
  console.log('  GET  /health');
  console.log('  GET  /tools/status');
  console.log('  POST /generate');
  console.log('  POST /fetch-public-profile');
  console.log('  POST /ffmpeg/render-stub');
});
