import type { InfluencerPlatform, TaskType, PipelineJob } from '../influencers/types';
import { getInfluencer } from '../influencers/registry';
import { getAccount } from '../influencers/accounts';
import { resolvePlaybookForGeneration } from '../influencers/playbooks';
import {
  createPipelineJob, updatePipelineJob, advancePipelineStage, getPipelineJob,
} from '../influencers/pipeline';
import { createTask, updateTask, getTask } from '../influencers/tasks';
import { generateCarousel, generateYouTube } from './carouselFactory';
import { buildGrowthPlaybook } from './styleStudy';
import { scheduleToBlotato } from './blotato';

export interface RunPipelineParams {
  influencerId: string;
  accountId: string;
  type: TaskType;
  brief: string;
  studyUrl?: string;
  autoSchedule?: boolean;
}

export interface RunPipelineResult {
  job: PipelineJob;
  taskId?: string;
  error?: string;
}

/**
 * Automation pipeline: investigate → dossier → generate in-character → review → schedule
 * Scoped: tenant → influencer → account → platform
 */
export const runAutomationPipeline = async (
  params: RunPipelineParams
): Promise<RunPipelineResult> => {
  const persona = getInfluencer(params.influencerId);
  const account = getAccount(params.accountId);
  if (!persona || !account) {
    return { job: createPipelineJob({ ...params, platform: 'instagram' }), error: 'Influencer or account not found in current tenant' };
  }

  const job = createPipelineJob({
    influencerId: params.influencerId,
    accountId: params.accountId,
    platform: account.platform,
    type: params.type,
    brief: params.brief,
    studyUrl: params.studyUrl,
  });

  try {
    // Stage 1: investigate (optional public profile study)
    if (params.studyUrl) {
      advancePipelineStage(job.id, 'investigate', `Studying public profile: ${params.studyUrl}`);
      const study = await buildGrowthPlaybook(params.influencerId, params.studyUrl, params.accountId);
      if (study.error && study.playbook?.status !== 'complete') {
        updatePipelineJob(job.id, { stage: 'failed', error: study.error });
        return { job: getPipelineJob(job.id)!, error: study.error };
      }
      advancePipelineStage(job.id, 'dossier', 'Growth playbook attached');
    } else {
      advancePipelineStage(job.id, 'dossier', 'Using existing growth playbook if any');
      const existing = resolvePlaybookForGeneration(params.influencerId, params.accountId);
      if (existing) {
        advancePipelineStage(job.id, 'dossier', `Loaded playbook from ${existing.sourceUrl}`);
      }
    }

    advancePipelineStage(job.id, 'generate', 'Copilot CLI generating content');
    const task = createTask({
      influencerId: params.influencerId,
      accountId: params.accountId,
      platform: account.platform,
      type: params.type,
      brief: params.brief,
      jobId: job.id,
      pipelineStage: 'generate',
    });
    updatePipelineJob(job.id, { taskId: task.id });
    updateTask(task.id, { status: 'generating', pipelineStage: 'generate' });

    const playbook = resolvePlaybookForGeneration(params.influencerId, params.accountId);

    if (params.type === 'carousel') {
      const { result, source, error } = await generateCarousel(
        persona, params.brief, undefined, playbook, params.accountId
      );
      updateTask(task.id, {
        result,
        status: 'review',
        pipelineStage: 'review',
        generatedBy: source,
        error,
      });
    } else {
      const isShort = params.type === 'short';
      const { result, source, error } = await generateYouTube(
        persona, params.brief, isShort, playbook, params.accountId
      );
      updateTask(task.id, {
        result,
        status: 'review',
        pipelineStage: 'review',
        generatedBy: source,
        error,
      });
    }

    advancePipelineStage(job.id, 'review', 'Content ready for review board');

    // Stage 3: optional auto-schedule stub
    if (params.autoSchedule && params.type === 'carousel') {
      const t = getTask(task.id);
      const caption = t?.result && 'caption' in t.result ? t.result.caption : params.brief;
      advancePipelineStage(job.id, 'schedule', 'Queueing to Blotato stub');
      scheduleToBlotato(task.id, caption, [account.platform as 'instagram'], new Date(Date.now() + 86400000).toISOString());
      updateTask(task.id, { status: 'scheduled', pipelineStage: 'schedule' });
      advancePipelineStage(job.id, 'done', 'Scheduled');
    } else {
      updatePipelineJob(job.id, { stage: 'review' });
    }

    return { job: getPipelineJob(job.id)!, taskId: task.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Pipeline failed';
    updatePipelineJob(job.id, { stage: 'failed', error: message }, message);
    return { job: getPipelineJob(job.id)!, error: message };
  }
};

export const pipelineStageLabel = (stage: PipelineJob['stage'], isAr: boolean): string => {
  const labels: Record<string, [string, string]> = {
    queued: ['Queued', 'في الانتظار'],
    investigate: ['Investigate', 'تحقيق عام'],
    dossier: ['Playbook', 'خطة النمو'],
    generate: ['Generate', 'توليد'],
    review: ['Review', 'مراجعة'],
    schedule: ['Schedule', 'جدولة'],
    done: ['Done', 'تم'],
    failed: ['Failed', 'فشل'],
  };
  const [en, ar] = labels[stage] ?? [stage, stage];
  return isAr ? ar : en;
};
