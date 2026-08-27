import type { ProductionTool, TaskType } from '../influencers/types';
import { checkCopilotHealth, getBridgeUrl } from './copilotClient';

export interface ToolAvailability {
  toolId: string;
  available: boolean;
  note?: string;
}

export interface ToolsStatus {
  copilot: boolean;
  ffmpeg: boolean;
  checkedAt: string;
}

/** Seed registry — Copilot CLI is the brain/router */
export const PRODUCTION_TOOLS: ProductionTool[] = [
  {
    id: 'copilot-cli',
    name: 'GitHub Copilot CLI',
    kind: 'cli',
    purpose: 'Brain/router — playbook synthesis, scripts, shot lists, routing decisions',
    limits: ['No private profile bypass', 'No fake engagement instructions', '120s timeout per call'],
    costLatencyHint: 'Included with Copilot sub · ~10–60s per generation',
    whenToUse: 'Always first for research, playbook, script, and content JSON',
    pipelineOrder: 1,
    pipelineStage: 'research',
  },
  {
    id: 'ffmpeg',
    name: 'ffmpeg',
    kind: 'cli',
    alsoAvailableAs: 'mcp',
    purpose: 'Local video assembly — concat clips, burn captions, export MP4',
    limits: ['Local binary only', 'No GPU encode guarantee', 'Max ~60s Shorts recommended without GPU'],
    costLatencyHint: 'Free local · seconds–minutes depending on length',
    whenToUse: 'After script + assets exist; heavy media processing',
    pipelineOrder: 6,
    pipelineStage: 'assemble',
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    kind: 'mcp',
    alsoAvailableAs: 'cli',
    purpose: 'Caption-to-speech / voiceover for reels and YouTube',
    limits: ['API key required', 'Character quota', 'No voice cloning of real people without consent'],
    costLatencyHint: 'SaaS · ~$5+/mo · 2–10s per clip',
    whenToUse: 'When script exists but no audio track; Gulf Arabic TTS',
    pipelineOrder: 4,
    pipelineStage: 'voice',
  },
  {
    id: 'blotato',
    name: 'Blotato (stub)',
    kind: 'mcp',
    purpose: 'Multi-platform schedule stub — Instagram, Threads, TikTok, X, YT Shorts',
    limits: ['Stub only — no live publish', 'No bought views or engagement pods'],
    costLatencyHint: 'Stub · instant',
    whenToUse: 'After review — queue post to schedule',
    pipelineOrder: 8,
    pipelineStage: 'schedule',
  },
  {
    id: 'notion',
    name: 'Notion',
    kind: 'mcp',
    purpose: 'Content calendar, playbook docs, approval workflows',
    limits: ['OAuth/API token', 'Rate limits on API'],
    costLatencyHint: 'SaaS · low latency reads',
    whenToUse: 'Control plane — shared calendar across agents',
    pipelineOrder: 2,
    pipelineStage: 'playbook',
  },
  {
    id: 'canva',
    name: 'Canva',
    kind: 'mcp',
    alsoAvailableAs: 'cli',
    purpose: 'Thumbnail + carousel design templates',
    limits: ['API access tier', 'Brand kit required for consistency'],
    costLatencyHint: 'SaaS · 5–30s per asset',
    whenToUse: 'Thumbnail/carousel when ffmpeg text-only is not enough',
    pipelineOrder: 5,
    pipelineStage: 'visuals',
  },
  {
    id: 'figma',
    name: 'Figma',
    kind: 'mcp',
    purpose: 'Slide/reel frame design system',
    limits: ['File access token', 'No auto-publish'],
    costLatencyHint: 'SaaS · design-time only',
    whenToUse: 'Custom visual system before batch production',
    pipelineOrder: 5,
    pipelineStage: 'visuals',
  },
  {
    id: 'youtube-data-api',
    name: 'YouTube Data API',
    kind: 'mcp',
    purpose: 'Upload, metadata, public analytics for owned channels',
    limits: ['OAuth for upload', 'Quota units per day', 'Public metrics only for reference study'],
    costLatencyHint: 'Google quota · upload 30s–5min',
    whenToUse: 'Control plane for YT publish after render',
    pipelineOrder: 8,
    pipelineStage: 'schedule',
  },
  {
    id: 'whisper',
    name: 'Whisper (local)',
    kind: 'cli',
    purpose: 'Transcription / caption timing for burned subs',
    limits: ['Local GPU/CPU', 'Model download size'],
    costLatencyHint: 'Free local · proportional to audio length',
    whenToUse: 'When you need SRT timing from voiceover',
    pipelineOrder: 5,
    pipelineStage: 'voice',
  },
];

export const getTool = (id: string): ProductionTool | undefined =>
  PRODUCTION_TOOLS.find((t) => t.id === id);

export const getToolsForPipeline = (taskType: TaskType): ProductionTool[] => {
  const order = taskType === 'carousel'
    ? ['copilot-cli', 'notion', 'canva', 'blotato']
    : ['copilot-cli', 'notion', 'elevenlabs', 'canva', 'ffmpeg', 'youtube-data-api', 'blotato'];
  return order
    .map((id) => getTool(id))
    .filter((t): t is ProductionTool => !!t)
    .sort((a, b) => a.pipelineOrder - b.pipelineOrder);
};

export const checkToolsStatus = async (): Promise<ToolsStatus> => {
  let copilot = false;
  let ffmpeg = false;
  try {
    const health = await checkCopilotHealth();
    copilot = health.copilotInstalled;
  } catch { /* offline */ }

  try {
    const res = await fetch(`${getBridgeUrl()}/tools/status`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = (await res.json()) as { ffmpeg?: boolean };
      ffmpeg = !!data.ffmpeg;
    }
  } catch { /* bridge offline */ }

  return { copilot, ffmpeg, checkedAt: new Date().toISOString() };
};

export const checkToolAvailability = async (toolId: string): Promise<ToolAvailability> => {
  const tool = getTool(toolId);
  if (!tool) return { toolId, available: false, note: 'Unknown tool' };

  const status = await checkToolsStatus();

  switch (toolId) {
    case 'copilot-cli':
      return { toolId, available: status.copilot, note: status.copilot ? undefined : 'Run npm run bridge + copilot auth login' };
    case 'ffmpeg':
      return { toolId, available: status.ffmpeg, note: status.ffmpeg ? undefined : 'Install ffmpeg locally; bridge will detect it' };
    case 'blotato':
      return { toolId, available: true, note: 'Stub connector — schedules locally only' };
    case 'elevenlabs':
    case 'notion':
    case 'canva':
    case 'figma':
    case 'youtube-data-api':
      return { toolId, available: false, note: 'Not connected — propose MCP connector below' };
    case 'whisper':
      return { toolId, available: false, note: 'Local CLI — install whisper.cpp or openai-whisper' };
    default:
      return { toolId, available: false };
  }
};
