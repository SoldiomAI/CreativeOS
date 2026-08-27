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
 *   POST /generate — { systemPrompt, userPrompt, jsonSchema? }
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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 512_000) reject(new Error('Body too large'));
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

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function json(res, status, body) {
  cors(res);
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

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    const check = await checkCopilotInstalled();
    return json(res, 200, {
      ok: check.installed,
      copilotInstalled: check.installed,
      version: check.version,
      installSteps: check.installed ? undefined : INSTALL_STEPS,
      error: check.installed ? undefined : 'copilot CLI not found in PATH',
    });
  }

  if (req.method === 'POST' && req.url === '/generate') {
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      return json(res, 400, { ok: false, error: err.message, source: 'copilot' });
    }

    const { systemPrompt = '', userPrompt = '', jsonSchema = '' } = body;
    const fullPrompt = `${systemPrompt}\n\n---\n\n${userPrompt}${jsonSchema ? `\n\nJSON schema:\n${jsonSchema}` : ''}\n\nRespond with ONLY valid JSON. No markdown.`;

    const check = await checkCopilotInstalled();
    if (!check.installed) {
      const fb = templateFallback(systemPrompt, userPrompt);
      return json(res, 503, {
        ok: false,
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
      return json(res, 200, {
        ok: true,
        source: 'copilot',
        text,
        json: parsed ?? undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const isNotFound = message.includes('ENOENT') || message.includes('not found');
      if (isNotFound) {
        return json(res, 503, {
          ok: false,
          source: 'copilot',
          error: message,
          installSteps: INSTALL_STEPS,
        });
      }
      const fb = templateFallback(systemPrompt, userPrompt);
      return json(res, 200, {
        ok: true,
        source: 'fallback',
        text: JSON.stringify(fb),
        json: fb,
        error: `Copilot error — using labeled fallback: ${message}`,
      });
    }
  }

  json(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`CreativeOS Copilot bridge listening on http://${HOST}:${PORT}`);
  console.log('  GET  /health');
  console.log('  POST /generate');
});
