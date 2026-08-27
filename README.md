# CreativeOS

**AI creative studio** — generate text, images, voiceovers, and short-form video in one workspace. Built with React 19, Vite, and pluggable AI providers (Google Gemini, OpenAI-compatible, Pollinations free tier, ElevenLabs).

**Live:** https://soldiomai.github.io/CreativeOS/ (installable PWA — works instantly with the free provider or demo mode, bring your own API keys for Gemini/OpenAI)

> **Part of a bigger system:** CreativeOS is the human **Creative Console** of the [Diwaniya AI Content OS](https://github.com/Soldiom/soldiom-instagram-os) — its creative engines (Hook Foundry, concepts, per-platform metadata) were ported into that system's `app/creative/` package as the autonomous Creative Brain, wired to a REHOOK/SCALE learning loop. This PWA remains fully standalone for hands-on creative work.

## AI Influencers (production layer)

CreativeOS includes a first-class **AI influencer production engine** — not a separate app. Each influencer is a persona with voice, dialect rules, platforms, and a task queue. Content generation runs through **GitHub Copilot CLI** (local brain), not cloud API keys.

### Quick start (influencers + Copilot)

```bash
npm install

# Terminal 1 — Copilot CLI bridge (required for real generation)
npm run bridge

# Terminal 2 — CreativeOS UI
npm run dev
```

Open **Influencers** in the sidebar (RTL Arabic UI, orange accents).

### Copilot CLI setup

1. Install: `npm install -g @github/copilot`
2. Authenticate: `copilot auth login` (or `export COPILOT_GITHUB_TOKEN=…`)
3. Start bridge: `npm run bridge` → listens on `http://127.0.0.1:4789`
4. Verify: `curl http://127.0.0.1:4789/health`

### How generation works

```
User assigns task → persona system prompt (voice + DO/DON'T + dialect table)
                  → POST http://127.0.0.1:4789/generate
                  → copilot -p "…" -s --no-ask-user
                  → JSON (title, hook, caption, slides)
                  → banned-word dialect pass (كيف→شلون, etc.)
                  → Review board → Blotato schedule stub → Export PNGs + caption.txt
```

If `copilot` is missing, the UI shows install/auth steps. A **labeled local template fallback** is used only as last resort.

### Production runbook (operator flow — today)

**One path:** Influencers → **Production line** (no separate assign / imitate modals).

```bash
cp .env.example .env.local   # optional — see connector keys below
npm run bridge               # Terminal 1 — Copilot + connector detection
npm run dev                  # Terminal 2
```

1. **Pick tenant** (top bar switcher)
2. **Production line** → create influencer → **add account** (destination + @handle)
3. Per account, set **goal** (one sentence) + **public reference URL** (required before run)
4. **اربط الحساب** — official connectors only; without keys → **export-only** (still runs full line through review)
5. **شغّل الحساب** — gated stages (no skips):  
   `connect → brief → investigate → playbook → predict → produce → review → schedule → publish`
6. **Review board** → **Approve** (human gate) → **Schedule** → **Export ZIP** or **Publish live** (live only if `connected`)

| Env var (bridge `.env.local`) | Effect |
| --- | --- |
| *(none)* + Copilot auth | Full line through **export** — production-ready today |
| `BLOTATO_API_KEY` | Instagram schedule via Blotato (not password scraping) |
| `YOUTUBE_CLIENT_ID` + `YOUTUBE_CLIENT_SECRET` | Enables YouTube Data API connect screen |
| `INSTAGRAM_APP_ID` (+ secret) | Meta Graph path; or use Blotato |

**Draft PR note:** Live OAuth upload is **not fully wired** — export-only production (ZIP + caption + Blotato local stub) works end-to-end today. Live publish unlocks when connector env keys are set and account shows **Connected**.

### Gated pipeline stages

Every job persists **stage history** on the task. Failures stay on the failed stage with error. Gap proposals appear after **produce**. Review cannot auto-skip.

### Influencer features

| Feature | Description |
| --- | --- |
| **Multi-tenant** | Login-lite tenant switcher — each workspace owns influencers, accounts, tasks (isolated localStorage) |
| **Multi-account** | Bind Instagram, YouTube, TikTok, etc. per influencer |
| **Gated production line** | 9 stages — goal + reference required; human review gate; export-only without live connectors |
| **Account model** | destination, goal, referenceUrl, connectionStatus (disconnected / connected / export-only) |
| **Growth Playbook** | **قلّد حساب** — public IG/YT URL → hashtag packs, cadence, format mix, 4-week organic plan, **success model** + **next-virality predictions** |
| **Builder orchestrator** | Copilot CLI routes tools in order: research → playbook → script → voice/visuals → assemble → review → schedule |
| **Tool registry** | Each tool: CLI/MCP kind, limits, latency hint, pipeline order — seed: Copilot, ffmpeg, ElevenLabs, Blotato, Notion, Canva, Figma, YouTube API |
| **Capability gaps** | After each run: missing tools with MCP vs CLI recommendation + "أضف للسيستم" connector spec stub |
| **Video path** | Script + shot list + voiceover + on-screen text + hashtags + thumbnail title; ffmpeg if available else labeled stub |
| **شغّل الحساب** | Brief from virality prediction → orchestrated generate → gap report → review → schedule |
| **Public style study** | Public metadata only — stops on private/login-walled profiles; original content, no impersonation by name/face |
| **Persona registry** | Create/edit influencers — name, bio, vibe, hooks, platforms |
| **Task queue** | Assign carousel or YouTube tasks; runs in-character via Copilot |
| **Instagram factory** | 6–7 slide carousels, Gulf dialect caption, slide editor + live preview |
| **Review board** | الجميع / للمراجعة / مجدول / منشور |
| **News sources** | Fetch now, add sources, tags |
| **Trend radar** | Rewrite trends بأسلوبي via Copilot |
| **Dialect table** | Banned words dictionary (MSA → Gulf) |
| **Analytics** | مين جاب شنو — followers, saves, shares + decision cards |
| **Blotato stub** | Schedule to Instagram, Threads, TikTok, X, YouTube Shorts |
| **Integrations** | Slots for Notion, Canva, Figma, ElevenLabs |
| **YouTube path** | Script + title + description + Shorts checkbox (stub) |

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
| `npm run bridge` | Start Copilot CLI bridge (port 4789) — required for influencer generation |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | TypeScript type checking |
| `npm run e2e` | Playwright e2e tests (builds + tests the production bundle) |

## Architecture

```
├── App.tsx                    # Shell: landing → sidebar + tab routing
├── i18n.tsx                   # EN/AR translations + RTL provider
├── components/
│   ├── InfluencersHub.tsx     # AI influencers: personas, tasks, IG factory, review
│   ├── StudioHub.tsx          # 4-tool studio launcher (Write/Design/Voice/Video)
│   ├── Studio.tsx             # Video pipeline (concepts → keyframe → Veo → social)
│   ├── EditorTool.tsx         # Image generation & editing
│   ├── tools/WriteTool.tsx    # Text generation
│   ├── tools/VoiceTool.tsx    # Text-to-speech
│   ├── Library.tsx            # Asset library (IndexedDB)
│   ├── PublishSheet.tsx       # Publish modal (Metricool / webhook / share)
│   └── Settings.tsx           # API keys, connections, aspect ratio, language
├── relay/                     # Optional Cloudflare Worker CORS relay for Metricool
├── server/
│   └── copilot-bridge.mjs     # Local HTTP bridge → GitHub Copilot CLI
└── services/
    ├── config.ts              # Key/aspect/language/connections storage + app events
    ├── influencers/           # Persona registry + task queue + tenant storage
    ├── production/            # Copilot client, carousel factory, dialect, export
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
