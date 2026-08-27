import type {
  GapProposal, OrchestratorStepResult, ProductionTask, TaskType,
  VideoProductionResult, CarouselResult,
} from '../influencers/types';
import type { ToolKind } from '../influencers/types';
import { getTool } from './tools';
import { ensureTenantContext, readTenantJson, writeTenantJson } from '../influencers/tenantStorage';

const CONNECTOR_SPECS_KEY = 'proposed-connectors';

export interface GapAnalysisContext {
  taskType: TaskType;
  orchestratorLog: OrchestratorStepResult[];
  toolsUsed: string[];
  result?: ProductionTask['result'];
  platform?: string;
}

const mkId = (): string => crypto.randomUUID?.() ?? `gap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/** MCP vs CLI decision rule */
export const recommendIntegrationKind = (
  capability: string,
  options?: { hasLocalBinary?: boolean; isSaaS?: boolean; isHeavyMedia?: boolean }
): { recommendation: ToolKind; alsoAvailableAs?: ToolKind; reason: string } => {
  const cap = capability.toLowerCase();

  if (cap.includes('ffmpeg') || cap.includes('whisper') || cap.includes('copilot')) {
    return {
      recommendation: 'cli',
      alsoAvailableAs: cap.includes('ffmpeg') ? 'mcp' : undefined,
      reason: 'Local binary / GPU-friendly media processing — CLI runs on your machine with files.',
    };
  }

  if (cap.includes('youtube') || cap.includes('notion') || cap.includes('drive') || cap.includes('blotato')) {
    return {
      recommendation: 'mcp',
      alsoAvailableAs: undefined,
      reason: 'SaaS/API control plane — MCP lets other agents share structured upload/calendar tools.',
    };
  }

  if (cap.includes('elevenlabs') || cap.includes('voice') || cap.includes('tts')) {
    return {
      recommendation: 'mcp',
      alsoAvailableAs: 'cli',
      reason: 'SaaS voice API for multi-account TTS; CLI fallback only if running local TTS engine.',
    };
  }

  if (cap.includes('canva') || cap.includes('figma') || cap.includes('thumbnail')) {
    return {
      recommendation: 'mcp',
      alsoAvailableAs: 'cli',
      reason: 'Design SaaS with API — MCP for control plane; CLI only if using local template renderer.',
    };
  }

  if (options?.isHeavyMedia) {
    return { recommendation: 'cli', alsoAvailableAs: 'mcp', reason: 'Heavy media → CLI; MCP for orchestration metadata.' };
  }

  return {
    recommendation: options?.isSaaS ? 'mcp' : 'cli',
    reason: options?.isSaaS
      ? 'Structured API tool shared across agents.'
      : 'Local processing or Copilot-like CLI workflow.',
  };
};

const stepFailedOrSkipped = (log: OrchestratorStepResult[], step: string): boolean => {
  const entry = log.find((s) => s.step === step);
  return !entry || entry.status === 'skipped' || entry.status === 'failed' || entry.status === 'stub';
};

/**
 * After a production run, list missing capabilities and MCP vs CLI recommendations.
 * Never recommends fake engagement, bought views, or private-profile bypass.
 */
export const analyzeCapabilityGaps = (ctx: GapAnalysisContext): GapProposal[] => {
  const proposals: GapProposal[] = [];
  const now = new Date().toISOString();
  const isVideo = ctx.taskType === 'short' || ctx.taskType === 'youtube';
  const videoResult = ctx.result && 'shotList' in ctx.result ? ctx.result as VideoProductionResult : undefined;
  const carouselResult = ctx.result && 'slides' in ctx.result ? ctx.result as CarouselResult : undefined;

  const add = (
    missingCapability: string,
    toolId: string,
    plugInHint: string,
    extra?: Partial<GapProposal>
  ): void => {
    const tool = getTool(toolId);
    const kind = recommendIntegrationKind(missingCapability, {
      isHeavyMedia: toolId === 'ffmpeg',
      isSaaS: tool?.kind === 'mcp',
    });
    proposals.push({
      id: mkId(),
      missingCapability,
      recommendation: tool?.kind ?? kind.recommendation,
      alsoAvailableAs: tool?.alsoAvailableAs ?? kind.alsoAvailableAs,
      reason: kind.reason,
      plugInHint,
      connectorSpecPath: `services/connectors/proposed/${toolId}.json`,
      status: 'proposed',
      createdAt: now,
      ...extra,
    });
  };

  if (stepFailedOrSkipped(ctx.orchestratorLog, 'voice') || (isVideo && !ctx.toolsUsed.includes('elevenlabs'))) {
    add(
      'Caption-to-speech / voiceover',
      'elevenlabs',
      'Wire ElevenLabs MCP in Settings → Connections; pass Gulf Arabic script from videoFactory output.'
    );
  }

  if (isVideo && (stepFailedOrSkipped(ctx.orchestratorLog, 'assemble') || videoResult?.renderStatus === 'stub')) {
    add(
      'Video render (MP4 assembly)',
      'ffmpeg',
      'Install ffmpeg locally; bridge /tools/status detects it. Pipeline calls /ffmpeg/render-stub or real concat.'
    );
  }

  if (isVideo && stepFailedOrSkipped(ctx.orchestratorLog, 'visuals')) {
    add(
      'Thumbnail / frame design',
      'canva',
      'Add Canva MCP connector — export thumbnailTitle + brand kit from playbook visualPatterns.'
    );
  }

  if (isVideo && ctx.platform === 'youtube' && !ctx.toolsUsed.includes('youtube-data-api')) {
    add(
      'YouTube upload + metadata',
      'youtube-data-api',
      'MCP connector with OAuth — upload rendered MP4, set title/tags/thumbnail from VideoProductionResult.'
    );
  }

  if (carouselResult && !ctx.toolsUsed.includes('canva')) {
    add(
      'Designed carousel frames (beyond text slides)',
      'figma',
      'Optional Figma MCP for frame templates; current path uses canvas exportSlides.'
    );
  }

  if (!ctx.toolsUsed.includes('notion')) {
    add(
      'Shared content calendar',
      'notion',
      'Notion MCP — sync fourWeekPlan + gap proposals for team approval.'
    );
  }

  if (stepFailedOrSkipped(ctx.orchestratorLog, 'schedule')) {
    add(
      'Multi-platform scheduling',
      'blotato',
      'Extend blotato.ts stub → real Blotato MCP when API key available.'
    );
  }

  return proposals;
};

export interface ConnectorSpec {
  id: string;
  toolId: string;
  kind: ToolKind;
  name: string;
  plugInHint: string;
  proposedAt: string;
  status: 'proposed' | 'accepted';
}

export const saveConnectorSpec = (proposal: GapProposal): ConnectorSpec => {
  ensureTenantContext();
  const spec: ConnectorSpec = {
    id: proposal.id,
    toolId: proposal.connectorSpecPath?.split('/').pop()?.replace('.json', '') ?? proposal.missingCapability,
    kind: proposal.recommendation,
    name: proposal.missingCapability,
    plugInHint: proposal.plugInHint,
    proposedAt: proposal.createdAt,
    status: 'proposed',
  };
  const all = readTenantJson<ConnectorSpec[]>(CONNECTOR_SPECS_KEY, []);
  all.unshift(spec);
  writeTenantJson(CONNECTOR_SPECS_KEY, all.slice(0, 50));
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
  return spec;
};

export const listConnectorSpecs = (): ConnectorSpec[] => {
  ensureTenantContext();
  return readTenantJson<ConnectorSpec[]>(CONNECTOR_SPECS_KEY, []);
};

export const acceptGapProposal = (proposal: GapProposal): GapProposal => {
  saveConnectorSpec(proposal);
  return { ...proposal, status: 'accepted' };
};
