import type {
  ProductionTask, TaskStatus, TaskType, CarouselResult, YouTubeResult, JobStage,
} from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';

const SUFFIX = 'tasks';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listTasks = (influencerId?: string): ProductionTask[] => {
  ensureTenantContext();
  const tenantId = getActiveTenantId();
  const all = readTenantJson<ProductionTask[]>(SUFFIX, []);
  return all
    .filter((t) => t.tenantId === tenantId)
    .filter((t) => !influencerId || t.influencerId === influencerId);
};

const persistAll = (tenantTasks: ProductionTask[]): void => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<ProductionTask[]>(SUFFIX, []);
  const other = all.filter((t) => t.tenantId !== tenantId);
  writeTenantJson(SUFFIX, [...other, ...tenantTasks]);
  emit();
};

export const getTask = (id: string): ProductionTask | undefined =>
  listTasks().find((t) => t.id === id);

export const createTask = (params: {
  influencerId: string;
  type: TaskType;
  brief: string;
  accountId?: string;
  platform?: ProductionTask['platform'];
  sourceId?: string;
  jobId?: string;
  jobStage?: JobStage;
  pipelineStage?: JobStage;
}): ProductionTask => {
  const now = new Date().toISOString();
  const stage = params.jobStage ?? params.pipelineStage ?? 'connect';
  const task: ProductionTask = {
    id: crypto.randomUUID?.() ?? `task-${Date.now()}`,
    tenantId: getActiveTenantId(),
    influencerId: params.influencerId,
    accountId: params.accountId,
    platform: params.platform,
    type: params.type,
    brief: params.brief,
    status: 'queued',
    jobStage: stage,
    pipelineStage: stage,
    jobId: params.jobId,
    sourceId: params.sourceId,
    stageHistory: [{ stage: 'connect', status: 'completed', at: now }],
    createdAt: now,
    updatedAt: now,
  };
  persistAll([task, ...listTasks()]);
  return task;
};

export const updateTask = (
  id: string,
  patch: Partial<Omit<ProductionTask, 'id' | 'createdAt' | 'tenantId'>>
): ProductionTask | undefined => {
  const list = listTasks();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return undefined;
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  persistAll(list);
  return list[idx];
};

export const updateTaskStatus = (id: string, status: TaskStatus): ProductionTask | undefined =>
  updateTask(id, { status });

export const saveCarouselResult = (
  id: string,
  result: CarouselResult,
  generatedBy: 'copilot' | 'fallback'
): ProductionTask | undefined =>
  updateTask(id, { result, status: 'review', jobStage: 'review', pipelineStage: 'review', generatedBy });

export const saveYouTubeResult = (
  id: string,
  result: YouTubeResult,
  generatedBy: 'copilot' | 'fallback'
): ProductionTask | undefined =>
  updateTask(id, { result, status: 'review', jobStage: 'review', pipelineStage: 'review', generatedBy });

export const updateCarouselSlides = (
  taskId: string,
  slides: CarouselResult['slides']
): ProductionTask | undefined => {
  const task = getTask(taskId);
  if (!task?.result || !('slides' in task.result)) return undefined;
  const result = { ...(task.result as CarouselResult), slides };
  return updateTask(taskId, { result });
};

export const deleteTask = (id: string): void => {
  persistAll(listTasks().filter((t) => t.id !== id));
};

export const tasksByReviewColumn = (
  column: 'all' | 'review' | 'scheduled' | 'published'
): ProductionTask[] => {
  // Never filter on `result` here — queued/generating tasks (no result yet)
  // and every result shape (carousel, YouTube, video) must stay visible on
  // the review board. Rendering decides how to display each shape.
  const all = listTasks();
  switch (column) {
    case 'review':
      return all.filter((t) => t.status === 'review' || t.status === 'queued' || t.status === 'generating');
    case 'scheduled':
      return all.filter((t) => t.status === 'scheduled');
    case 'published':
      return all.filter((t) => t.status === 'published');
    default:
      return all;
  }
};
