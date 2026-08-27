import type { JobStage, TaskType, PipelineJob, ProductionTask, StageHistoryEntry } from '../influencers/types';
import { getInfluencer } from '../influencers/registry';
import { getAccount, accountReadyForProduction, canLivePublish } from '../influencers/accounts';
import { resolvePlaybookForGeneration } from '../influencers/playbooks';
import {
  createPipelineJob, updatePipelineJob, getPipelineJob,
} from '../influencers/pipeline';
import { createTask, updateTask, getTask } from '../influencers/tasks';
import { buildGrowthPlaybook, getRunAccountBrief } from './styleStudy';
import { runProductionOrchestrator } from './orchestrator';
import { scheduleToBlotato } from './blotato';
import { appendStageHistory, jobStageLabel } from './jobStages';

export interface StartProductionParams {
  influencerId: string;
  accountId: string;
  type: TaskType;
  brief?: string;
}

export interface ProductionLineResult {
  job: PipelineJob;
  taskId?: string;
  error?: string;
}

const failJob = (
  jobId: string,
  stage: JobStage,
  history: StageHistoryEntry[],
  message: string
): ProductionLineResult => {
  updatePipelineJob(jobId, {
    stage: 'failed',
    error: message,
    stageHistory: appendStageHistory(history, stage, 'failed', undefined, message),
  }, message);
  return { job: getPipelineJob(jobId)!, error: message };
};

const advance = (
  jobId: string,
  stage: JobStage,
  history: StageHistoryEntry[],
  note: string
): StageHistoryEntry[] => {
  const next = appendStageHistory(history, stage, 'completed', note);
  updatePipelineJob(jobId, { stage, stageHistory: next }, note);
  return next;
};

/**
 * Gated production line — stages 1–6 run automatically; stops at review for human approval.
 * No skips. Uses account.referenceUrl for investigate (public only).
 */
export const startProductionLine = async (
  params: StartProductionParams
): Promise<ProductionLineResult> => {
  const persona = getInfluencer(params.influencerId);
  const account = getAccount(params.accountId);

  if (!persona || !account) {
    return {
      job: createPipelineJob({
        influencerId: params.influencerId,
        accountId: params.accountId,
        platform: 'instagram',
        type: params.type,
        brief: params.brief ?? '',
      }),
      error: 'Influencer or account not found',
    };
  }

  if (!accountReadyForProduction(account)) {
    return {
      job: createPipelineJob({
        influencerId: params.influencerId,
        accountId: params.accountId,
        platform: account.destination,
        type: params.type,
        brief: params.brief ?? '',
      }),
      error: 'Set goal and public reference URL on the account before running production.',
    };
  }

  const existingPb = resolvePlaybookForGeneration(params.influencerId, params.accountId);
  const brief = params.brief?.trim()
    || (existingPb ? getRunAccountBrief(existingPb) : '')
    || account.goal;

  const job = createPipelineJob({
    influencerId: params.influencerId,
    accountId: params.accountId,
    platform: account.destination,
    type: params.type,
    brief,
    studyUrl: account.referenceUrl,
  });

  let history: StageHistoryEntry[] = appendStageHistory([], 'connect', 'active', 'Account linked');

  try {
    history = advance(job.id, 'connect', history, `@${account.handle} · ${account.destination}`);
    history = appendStageHistory(history, 'brief', 'active');
    if (!account.goal.trim() || !account.referenceUrl.trim()) {
      return failJob(job.id, 'brief', history, 'Goal and reference URL required');
    }
    history = advance(job.id, 'brief', history, `Goal: ${account.goal.slice(0, 80)}`);

    history = appendStageHistory(history, 'investigate', 'active');
    const study = await buildGrowthPlaybook(params.influencerId, account.referenceUrl, params.accountId);
    if (!study.playbook || study.playbook.status !== 'complete') {
      const err = study.error ?? study.playbook?.error ?? 'Reference profile unavailable or private';
      return failJob(job.id, 'investigate', history, err);
    }
    history = advance(job.id, 'investigate', history, `Public study: ${account.referenceUrl}`);

    history = appendStageHistory(history, 'playbook', 'active');
    const playbook = resolvePlaybookForGeneration(params.influencerId, params.accountId);
    if (!playbook || playbook.status !== 'complete') {
      return failJob(job.id, 'playbook', history, 'Growth playbook incomplete');
    }
    history = advance(job.id, 'playbook', history, 'Hashtags + cadence + 4-week plan ready');

    history = appendStageHistory(history, 'predict', 'active');
    const pred = playbook.nextViralitySteps?.[0];
    history = advance(
      job.id,
      'predict',
      history,
      pred ? `Next: ${pred.format} — ${pred.hook} (${pred.label})` : 'Using 4-week plan'
    );

    history = appendStageHistory(history, 'produce', 'active');
    const task = createTask({
      influencerId: params.influencerId,
      accountId: params.accountId,
      platform: account.destination,
      type: params.type,
      brief,
      jobId: job.id,
      jobStage: 'produce',
    });
    updatePipelineJob(job.id, { taskId: task.id });
    updateTask(task.id, { status: 'generating', jobStage: 'produce', stageHistory: history });

    const orchestrated = await runProductionOrchestrator({
      persona,
      brief,
      taskType: params.type,
      accountId: params.accountId,
      platform: account.destination,
      playbook,
    });

    history = advance(job.id, 'produce', history, `Generated (${orchestrated.source})`);

    updateTask(task.id, {
      result: orchestrated.result,
      status: 'review',
      jobStage: 'review',
      generatedBy: orchestrated.source,
      error: orchestrated.error,
      orchestratorLog: orchestrated.orchestratorLog,
      toolsUsed: orchestrated.toolsUsed,
      gapProposals: orchestrated.gapProposals,
      stageHistory: appendStageHistory(history, 'review', 'active', 'Awaiting human approval'),
      reviewApproved: false,
    });

    updatePipelineJob(job.id, {
      stage: 'review',
      orchestratorLog: orchestrated.orchestratorLog,
      gapProposals: orchestrated.gapProposals,
      stageHistory: appendStageHistory(history, 'review', 'active', 'Human review required'),
    });

    return { job: getPipelineJob(job.id)!, taskId: task.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Production line failed';
    const current = getPipelineJob(job.id);
    return failJob(job.id, current?.stage ?? 'produce', history, message);
  }
};

const FALLBACK_HOLD_ERROR =
  'HOLD: fallback content — regenerate with Copilot before it can advance. Fallback output never schedules or publishes.';

const taskOnFallbackHold = (task: ProductionTask | undefined): boolean =>
  task?.generatedBy === 'fallback';

export interface PipelineActionResult {
  task?: ProductionTask;
  error?: string;
}

export const approveReview = (taskId: string): PipelineActionResult => {
  const task = getTask(taskId);
  if (!task || task.jobStage !== 'review') return { error: 'Task is not at review stage' };
  if (taskOnFallbackHold(task)) return { error: FALLBACK_HOLD_ERROR };
  const history = appendStageHistory(task.stageHistory, 'review', 'completed', 'Approved by operator');
  const updated = updateTask(taskId, {
    reviewApproved: true,
    status: 'review',
    jobStage: 'schedule',
    stageHistory: appendStageHistory(history, 'schedule', 'active', 'Ready to schedule'),
  });
  return { task: updated };
};

export const scheduleProductionTask = (taskId: string, scheduledAt?: string): PipelineActionResult => {
  const task = getTask(taskId);
  if (!task?.reviewApproved) return { error: 'Task not approved for schedule' };
  if (taskOnFallbackHold(task)) return { error: FALLBACK_HOLD_ERROR };
  const account = task.accountId ? getAccount(task.accountId) : undefined;
  const when = scheduledAt ?? new Date(Date.now() + 86400000).toISOString();

  let caption = task.brief;
  if (task.result && 'caption' in task.result) caption = task.result.caption;
  else if (task.result && 'description' in task.result) caption = task.result.description;

  const blotatoPlatform = account?.destination === 'youtube' ? 'youtube_shorts' : (account?.destination ?? 'instagram');
  scheduleToBlotato(taskId, caption, [blotatoPlatform as 'instagram' | 'youtube_shorts'], when);

  const history = appendStageHistory(
    appendStageHistory(task.stageHistory, 'schedule', 'completed', `Scheduled ${when}`),
    'publish',
    'active',
    canLivePublish(account) ? 'Ready for live publish' : 'Export-only — connector not live'
  );

  const updated = updateTask(taskId, {
    status: 'scheduled',
    jobStage: 'publish',
    stageHistory: history,
  });
  return { task: updated };
};

export const publishProductionTask = (taskId: string): PipelineActionResult => {
  const task = getTask(taskId);
  if (!task) return { error: 'Task not found' };
  if (taskOnFallbackHold(task)) return { error: FALLBACK_HOLD_ERROR };
  const account = task.accountId ? getAccount(task.accountId) : undefined;

  if (!canLivePublish(account)) {
    return { error: 'Live publish blocked — account is export-only. Connect official API first.' };
  }

  const history = appendStageHistory(task.stageHistory, 'publish', 'completed', 'Published via official connector');
  const updated = updateTask(taskId, {
    status: 'published',
    jobStage: 'publish',
    publishMode: 'live',
    stageHistory: history,
  });
  return { task: updated };
};

export const exportProductionTask = (taskId: string): PipelineActionResult => {
  const task = getTask(taskId);
  if (!task) return { error: 'Task not found' };
  if (taskOnFallbackHold(task)) return { error: FALLBACK_HOLD_ERROR };
  const history = appendStageHistory(task.stageHistory, 'publish', 'completed', 'Exported locally');
  const updated = updateTask(taskId, {
    status: 'published',
    jobStage: 'publish',
    publishMode: 'export',
    stageHistory: history,
  });
  return { task: updated };
};

/**
 * The only way out of a fallback HOLD: re-run the orchestrator on the same
 * task. The hold clears only if the new generation really came from Copilot.
 */
export const regenerateTask = async (taskId: string): Promise<PipelineActionResult> => {
  const task = getTask(taskId);
  if (!task) return { error: 'Task not found' };
  const persona = getInfluencer(task.influencerId);
  if (!persona) return { error: 'Influencer not found' };

  updateTask(taskId, { status: 'generating', jobStage: 'produce' });
  const orchestrated = await runProductionOrchestrator({
    persona,
    brief: task.brief,
    taskType: task.type,
    accountId: task.accountId,
    platform: task.platform,
  });

  const history = appendStageHistory(
    task.stageHistory,
    'produce',
    'completed',
    `Regenerated (${orchestrated.source})`
  );
  const updated = updateTask(taskId, {
    result: orchestrated.result,
    status: 'review',
    jobStage: 'review',
    generatedBy: orchestrated.source,
    error: orchestrated.error,
    orchestratorLog: orchestrated.orchestratorLog,
    toolsUsed: orchestrated.toolsUsed,
    gapProposals: orchestrated.gapProposals,
    stageHistory: appendStageHistory(history, 'review', 'active', 'Awaiting human approval'),
    reviewApproved: false,
  });
  if (orchestrated.source === 'fallback') {
    return { task: updated, error: FALLBACK_HOLD_ERROR };
  }
  return { task: updated };
};

export { jobStageLabel as pipelineStageLabel };

/** @deprecated */
export const runAutomationPipeline = startProductionLine;
