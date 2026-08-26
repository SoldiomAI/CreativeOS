# CreativeOS

**AI creative studio** — generate text, images, voiceovers, and short-form video in one workspace. Built with React 19, Vite, and pluggable AI providers (Google Gemini, OpenAI-compatible, Pollinations free tier, ElevenLabs).

**Live:** https://soldiomai.github.io/CreativeOS/ (installable PWA — works instantly with the free provider or demo mode, bring your own API keys for Gemini/OpenAI)

> **Part of a bigger system:** CreativeOS is the human **Creative Console** of the [Diwaniya AI Content OS](https://github.com/Soldiom/soldiom-instagram-os) — its creative engines (Hook Foundry, concepts, per-platform metadata) were ported into that system's `app/creative/` package as the autonomous Creative Brain, wired to a REHOOK/SCALE learning loop. This PWA remains fully standalone for hands-on creative work.

## Features

- **✍️ Write** — scripts, hooks, captions, and ad copy with tone & platform presets
- **🎨 Design** — text-to-image and AI image editing
- **🎙️ Voice** — text-to-speech with 6 studio voices; optional dedicated **ElevenLabs** engine
- **🎬 Video** — full pipeline: concept ideation → keyframe → Veo 3.1 video → social distribution kit, with recent-video history
- **📦 Asset Library** — every generation saved locally (IndexedDB): search, tags, preview, share, download, delete
- **📤 Connections** — publish anywhere: schedule to **Metricool**, route through **webhooks** (Zapier / Make / n8n), or use the native share sheet & compose links — all keys stay in your browser
- **🔌 Providers** — Google Gemini, any OpenAI-compatible endpoint (OpenRouter, LiteLLM, local), or **Pollinations — free, no API key**, switchable in Settings
- **🌐 Bilingual** — English / العربية with full RTL layout
- **📱 PWA** — installable, offline-capable shell with auto-update
- **🧪 Demo mode** — no API key? The whole UI works with locally generated placeholder assets

## Quick start

**Prerequisite:** Node.js 20+

```bash
npm install
npm run dev
```

That's it — the app starts in **demo mode** with placeholder generations.

### Enable real AI generation

Open **Settings** in the app and pick a provider:

- **Pollinations (Free)** — real text and image generation with **no API key and no signup** (rate-limited free tier; voice, image editing & video need a keyed provider)
- **Google Gemini** — key from [Google AI Studio](https://aistudio.google.com/apikey) (or set `GEMINI_API_KEY` in `.env.local` for dev)
- **OpenAI-compatible** — key + optional base URL (api.openai.com, OpenRouter, LiteLLM, local server)
- **Voice engine** — optionally route voiceovers through [ElevenLabs](https://elevenlabs.io) with its own key

Keys are stored in your browser's localStorage; they never leave your machine except in direct calls to the chosen API.

## Publishing (Connections)

CreativeOS can push what you create out to the real world — configured under **Settings → Connections**, used from the **Publish** button on any library asset or **Launch Campaign** in the video studio. Everything is bring-your-own-key and client-side; CreativeOS has no servers.

### Metricool (scheduling)

Schedule posts straight into your [Metricool](https://metricool.com) planner:

1. In Metricool (Advanced plan) go to **Settings → API** and copy your **API token** and **user ID**.
2. Paste both in **Settings → Connections → Metricool** and hit **Check connection** — your brands appear; pick one.
3. Metricool's API doesn't allow direct browser calls (CORS), so deploy the free ~60-line Cloudflare Worker in [`relay/`](relay/README.md) (2 minutes, dashboard paste or `wrangler deploy`) and paste its URL into the **CORS relay URL** field. Your token flows browser → your relay → Metricool only.
4. Publish: posts land as **planner drafts** by default (or scheduled to auto-publish). v1 sends text + schedule; attach media inside Metricool's planner.

### Webhooks (Zapier / Make / n8n / custom)

Add any number of webhook URLs and CreativeOS POSTs a self-describing JSON payload — caption, hashtags, platforms, schedule, and the asset itself as base64 (up to 8MB) — so a Zap or scenario can route it to Buffer, Drive, Discord, socials, anywhere:

```json
{
  "source": "creativeos",
  "version": 1,
  "draft": { "text": "...", "hashtags": ["..."], "platforms": ["instagram"], "scheduledAt": null },
  "asset": { "type": "image", "mime": "image/png", "dataBase64": "..." }
}
```

Use **Send test** next to each webhook to fire a sample payload while mapping fields in your automation tool.

### Share

The Share pane uses the system share sheet (with the media file where supported), one-click compose links for X, WhatsApp, Telegram and LinkedIn, plus copy-caption and download-media buttons.

## Deployment

Pushes to `main` auto-deploy to **GitHub Pages** via `.github/workflows/deploy.yml` (build with `BASE_PATH=/CreativeOS/`, upload `dist/`, deploy). The site is a static SPA — no server, no stored secrets.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | TypeScript type checking |
| `npm run e2e` | Playwright e2e tests (builds + tests the production bundle) |

## Architecture

```
├── App.tsx                    # Shell: landing → sidebar + tab routing
├── i18n.tsx                   # EN/AR translations + RTL provider
├── components/
│   ├── StudioHub.tsx          # 4-tool studio launcher (Write/Design/Voice/Video)
│   ├── Studio.tsx             # Video pipeline (concepts → keyframe → Veo → social)
│   ├── EditorTool.tsx         # Image generation & editing
│   ├── tools/WriteTool.tsx    # Text generation
│   ├── tools/VoiceTool.tsx    # Text-to-speech
│   ├── Library.tsx            # Asset library (IndexedDB)
│   ├── PublishSheet.tsx       # Publish modal (Metricool / webhook / share)
│   └── Settings.tsx           # API keys, connections, aspect ratio, language
├── relay/                     # Optional Cloudflare Worker CORS relay for Metricool
└── services/
    ├── config.ts              # Key/aspect/language/connections storage + app events
    ├── library.ts             # IndexedDB asset store (idb)
    ├── geminiService.ts       # Facade over the active provider (lazy-loaded)
    ├── connectors/
    │   ├── metricool.ts       # Metricool planner scheduling (direct → relay fetch)
    │   ├── webhook.ts         # Universal webhook payloads (Zapier/Make/n8n)
    │   └── share.ts           # Web Share API + compose-intent links
    └── providers/
        ├── types.ts           # GenerationProvider interface
        ├── gemini.ts          # Google Gemini implementation
        ├── openai.ts          # OpenAI-compatible implementation
        ├── pollinations.ts    # Free keyless provider (pollinations.ai)
        ├── elevenlabs.ts      # Dedicated ElevenLabs speech engine
        └── demo.ts            # Offline placeholder implementation
```

**Provider layer:** all generation goes through a single `GenerationProvider` interface, resolved lazily per call — heavy SDKs stay out of the initial bundle (code-split with `React.lazy` tabs + dynamic provider imports). With no API key, the `DemoProvider` produces placeholder assets entirely in the browser (canvas images, WAV chimes, WebM clips) — so the app is always usable.

**Models used:** `gemini-2.5-flash` (text/JSON) · `imagen-4.0-generate-001` (images) · `gemini-2.5-flash-image` (editing) · `gemini-2.5-flash-preview-tts` (speech) · `veo-3.1-fast-generate-preview` (video)

## License

MIT — see [LICENSE](LICENSE).
