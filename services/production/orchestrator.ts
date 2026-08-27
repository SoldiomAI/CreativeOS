import type {
  InfluencerPersona, GrowthPlaybook, TaskType,
  OrchestratorStepResult, CarouselResult, VideoProductionResult,
} from '../influencers/types';
import { resolvePlaybookForGeneration } from '../influencers/playbooks';
import { generateCarousel } from './carouselFactory';
import { generateVideoProduction } from './videoFactory';
import { checkToolAvailability } from './tools';
import { analyzeCapabilityGaps, type GapAnalysisContext } from './gapAnalysis';
import type { GapProposal } from '../influencers/types';

export interface OrchestratorParams {
  persona: InfluencerPersona;
  brief: string;
  taskType: TaskType;
  accountId?: string;
  platform?: string;
  playbook?: GrowthPlaybook | null;
  sourceHeadline?: string;
}

export interface OrchestratorResult {
  result: CarouselResult | VideoProductionResult;
  source: 'copilot' | 'fallback';
  error?: string;
  orchestratorLog: OrchestratorStepResult[];
  toolsUsed: string[];
  gapProposals: GapProposal[];
}

const logStep = (
  log: OrchestratorStepResult[],
  step: string,
  toolId: string,
  status: OrchestratorStepResult['status'],
  note?: string
): void => {
  log.push({ step, toolId, status, note });
};

/**
 * Ordered production pipeline — Copilot CLI routes each stage.
 * Skips or stubs tools that are missing; gap report proposes MCP vs CLI after run.
 */
export const runProductionOrchestrator = async (
  params: OrchestratorParams
): Promise<OrchestratorResult> => {
  const log: OrchestratorStepResult[] = [];
  const toolsUsed: string[] = [];
  const playbook = params.playbook ?? resolvePlaybookForGeneration(params.persona.id, params.accountId);

  // 1 — Research / brain (Copilot)
  const copilotAvail = await checkToolAvailability('copilot-cli');
  if (copilotAvail.available) {
    toolsUsed.push('copilot-cli');
    logStep(log, 'research', 'copilot-cli', 'done', 'Copilot CLI brain active');
  } else {
    logStep(log, 'research', 'copilot-cli', 'failed', copilotAvail.note);
  }

  // 2 — Playbook
  if (playbook?.status === 'complete') {
    toolsUsed.push('copilot-cli');
    logStep(log, 'playbook', 'copilot-cli', 'done', `Playbook loaded: ${playbook.sourceUrl}`);
    if (playbook.successModel) {
      logStep(log, 'playbook', 'copilot-cli', 'done', `Success model: ${playbook.successModel.whyAccountGrew.slice(0, 80)}…`);
    }
    if (playbook.nextViralitySteps?.length) {
      const v = playbook.nextViralitySteps[0];
      logStep(log, 'playbook', 'copilot-cli', 'done', `Next-step prediction: ${v.format} / ${v.hook}`);
    }
  } else {
    logStep(log, 'playbook', 'notion', 'skipped', 'No playbook — run قلّد حساب first for best results');
  }

  // 3 — Notion calendar (optional MCP)
  const notionAvail = await checkToolAvailability('notion');
  logStep(log, 'calendar', 'notion', notionAvail.available ? 'done' : 'skipped', notionAvail.note);

  let result: CarouselResult | VideoProductionResult;
  let source: 'copilot' | 'fallback';
  let error: string | undefined;

  const isVideo = params.taskType === 'short' || params.taskType === 'youtube';

  if (isVideo) {
    // 4 — Script + shot list (Copilot)
    logStep(log, 'script', 'copilot-cli', copilotAvail.available ? 'done' : 'stub', 'Generating script + shot list');
    const isShort = params.taskType === 'short';
    const gen = await generateVideoProduction(
      params.persona, params.brief, isShort, playbook, params.accountId
    );
    result = gen.result;
    source = gen.source;
    error = gen.error;
    toolsUsed.push('copilot-cli');

    // 5 — Voice (ElevenLabs MCP — usually missing)
    const voiceAvail = await checkToolAvailability('elevenlabs');
    logStep(
      log, 'voice', 'elevenlabs',
      voiceAvail.available ? 'done' : 'stub',
      voiceAvail.available ? 'Voiceover generated' : 'Voiceover text ready — no TTS connected'
    );
    if (voiceAvail.available) toolsUsed.push('elevenlabs');

    // 6 — Visuals / thumbnail (Canva MCP — usually missing)
    const canvaAvail = await checkToolAvailability('canva');
    logStep(
      log, 'visuals', 'canva',
      canvaAvail.available ? 'done' : 'stub',
      canvaAvail.available ? 'Thumbnail designed' : `Thumbnail title: ${(result as VideoProductionResult).thumbnailTitle}`
    );
    if (canvaAvail.available) toolsUsed.push('canva');

    // 7 — Assemble (ffmpeg)
    const ffmpegAvail = await checkToolAvailability('ffmpeg');
    const vResult = result as VideoProductionResult;
    const assembleStatus = vResult.renderStatus === 'ffmpeg' ? 'done' : vResult.renderStatus === 'stub' ? 'stub' : 'skipped';
    logStep(
      log, 'assemble', 'ffmpeg', assembleStatus,
      vResult.renderNote ?? ffmpegAvail.note
    );
    if (vResult.renderStatus === 'ffmpeg') toolsUsed.push('ffmpeg');

  } else {
    // Carousel path
    logStep(log, 'script', 'copilot-cli', 'done', 'Generating carousel JSON');
    const gen = await generateCarousel(
      params.persona, params.brief, params.sourceHeadline, playbook, params.accountId
    );
    result = gen.result;
    source = gen.source;
    error = gen.error;
    toolsUsed.push('copilot-cli');

    const canvaAvail = await checkToolAvailability('canva');
    logStep(log, 'visuals', 'canva', canvaAvail.available ? 'done' : 'stub', 'Slides via canvas exportSlides');
  }

  // 8 — Review (always local UI)
  logStep(log, 'review', 'creativeos-ui', 'done', 'Ready for review board');

  // 9 — Schedule stub check
  const blotatoAvail = await checkToolAvailability('blotato');
  logStep(log, 'schedule', 'blotato', blotatoAvail.available ? 'stub' : 'skipped', 'Schedule happens after human review');

  // Gap analysis
  const gapCtx: GapAnalysisContext = {
    taskType: params.taskType,
    orchestratorLog: log,
    toolsUsed,
    result,
    platform: params.platform,
  };
  const gapProposals = analyzeCapabilityGaps(gapCtx);

  return { result, source, error, orchestratorLog: log, toolsUsed, gapProposals };
};

export const orchestratorStepLabel = (step: string, isAr: boolean): string => {
  const labels: Record<string, [string, string]> = {
    research: ['Research', 'بحث'],
    playbook: ['Playbook', 'خطة النمو'],
    calendar: ['Calendar', 'تقويم'],
    script: ['Script', 'سيناريو'],
    voice: ['Voice', 'صوت'],
    visuals: ['Visuals', 'مرئيات'],
    assemble: ['Assemble', 'تجميع'],
    review: ['Review', 'مراجعة'],
    schedule: ['Schedule', 'جدولة'],
  };
  const [en, ar] = labels[step] ?? [step, step];
  return isAr ? ar : en;
};
