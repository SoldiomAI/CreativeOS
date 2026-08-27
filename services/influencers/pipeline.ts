import type { PipelineJob, JobStage, TaskType, InfluencerPlatform } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';
import { JOB_STAGES } from '../production/jobStages';

const SUFFIX = 'pipelineJobs';

export const listPipelineJobs = (influencerId?: string): PipelineJob[] => {
  ensureTenantContext();
  const tenantId = getActiveTenantId();
  return readTenantJson<PipelineJob[]>(SUFFIX, [])
    .filter((j) => j.tenantId === tenantId)
    .filter((j) => !influencerId || j.influencerId === influencerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
};

export const getPipelineJob = (id: string): PipelineJob | undefined =>
  listPipelineJobs().find((j) => j.id === id);

const persist = (tenantJobs: PipelineJob[]): void => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<PipelineJob[]>(SUFFIX, []);
  const other = all.filter((j) => j.tenantId !== tenantId);
  writeTenantJson(SUFFIX, [...other, ...tenantJobs]);
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const createPipelineJob = (params: {
  influencerId: string;
  accountId: string;
  platform: InfluencerPlatform;
  type: TaskType;
  brief: string;
  studyUrl?: string;
}): PipelineJob => {
  const now = new Date().toISOString();
  const job: PipelineJob = {
    id: crypto.randomUUID?.() ?? `job-${Date.now()}`,
    tenantId: getActiveTenantId(),
    influencerId: params.influencerId,
    accountId: params.accountId,
    platform: params.platform,
    type: params.type,
    brief: params.brief,
    studyUrl: params.studyUrl,
    stage: 'connect',
    logs: [`[${now}] Production job created`],
    stageHistory: [{ stage: 'connect', status: 'active', at: now, note: 'Job queued' }],
    createdAt: now,
    updatedAt: now,
  };
  persist([job, ...listPipelineJobs()]);
  return job;
};

export const updatePipelineJob = (
  id: string,
  patch: Partial<Omit<PipelineJob, 'id' | 'createdAt' | 'tenantId'>>,
  log?: string
): PipelineJob | undefined => {
  const list = listPipelineJobs();
  const idx = list.findIndex((j) => j.id === id);
  if (idx < 0) return undefined;
  const logs = [...list[idx].logs];
  if (log) logs.push(`[${new Date().toISOString()}] ${log}`);
  list[idx] = { ...list[idx], ...patch, logs, updatedAt: new Date().toISOString() };
  persist(list);
  return list[idx];
};

export const advancePipelineStage = (id: string, stage: JobStage, log?: string): void => {
  updatePipelineJob(id, { stage }, log ?? `Stage → ${stage}`);
};

export const PIPELINE_STAGES = JOB_STAGES;
