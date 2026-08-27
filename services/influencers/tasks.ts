import type { ProductionTask, TaskStatus, TaskType, CarouselResult, YouTubeResult } from './types';

const LS_TASKS = 'creativeos.productionTasks';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listTasks = (influencerId?: string): ProductionTask[] => {
  try {
    const raw = localStorage.getItem(LS_TASKS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProductionTask[];
    if (!Array.isArray(parsed)) return [];
    return influencerId ? parsed.filter((t) => t.influencerId === influencerId) : parsed;
  } catch {
    return [];
  }
};

const persist = (list: ProductionTask[]): void => {
  localStorage.setItem(LS_TASKS, JSON.stringify(list));
  emit();
};

export const getTask = (id: string): ProductionTask | undefined =>
  listTasks().find((t) => t.id === id);

export const createTask = (
  influencerId: string,
  type: TaskType,
  brief: string,
  sourceId?: string
): ProductionTask => {
  const now = new Date().toISOString();
  const task: ProductionTask = {
    id: crypto.randomUUID?.() ?? `task-${Date.now()}`,
    influencerId,
    type,
    brief,
    status: 'queued',
    sourceId,
    createdAt: now,
    updatedAt: now,
  };
  persist([task, ...listTasks()]);
  return task;
};

export const updateTask = (
  id: string,
  patch: Partial<Omit<ProductionTask, 'id' | 'createdAt'>>
): ProductionTask | undefined => {
  const list = listTasks();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return undefined;
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  persist(list);
  return list[idx];
};

export const updateTaskStatus = (id: string, status: TaskStatus): ProductionTask | undefined =>
  updateTask(id, { status });

export const saveCarouselResult = (
  id: string,
  result: CarouselResult,
  generatedBy: 'copilot' | 'fallback'
): ProductionTask | undefined =>
  updateTask(id, { result, status: 'review', generatedBy });

export const saveYouTubeResult = (
  id: string,
  result: YouTubeResult,
  generatedBy: 'copilot' | 'fallback'
): ProductionTask | undefined =>
  updateTask(id, { result, status: 'review', generatedBy });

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
  persist(listTasks().filter((t) => t.id !== id));
};

export const tasksByReviewColumn = (
  column: 'all' | 'review' | 'scheduled' | 'published'
): ProductionTask[] => {
  const all = listTasks().filter((t) => t.type === 'carousel' && t.result);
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
