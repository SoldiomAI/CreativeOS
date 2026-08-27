import type { JobStage, StageHistoryEntry } from '../influencers/types';

export const JOB_STAGES: JobStage[] = [
  'connect',
  'brief',
  'investigate',
  'playbook',
  'predict',
  'produce',
  'review',
  'schedule',
  'publish',
];

export const jobStageIndex = (stage: JobStage): number =>
  stage === 'failed' ? -1 : JOB_STAGES.indexOf(stage);

export const isStageBefore = (a: JobStage, b: JobStage): boolean =>
  jobStageIndex(a) < jobStageIndex(b);

export const appendStageHistory = (
  history: StageHistoryEntry[] | undefined,
  stage: JobStage,
  status: StageHistoryEntry['status'],
  note?: string,
  error?: string
): StageHistoryEntry[] => {
  const prev = (history ?? []).map((h) =>
    h.status === 'active' ? { ...h, status: 'completed' as const } : h
  );
  return [...prev, { stage, status, at: new Date().toISOString(), note, error }];
};

export const jobStageLabel = (stage: JobStage, isAr: boolean): string => {
  const labels: Record<JobStage, [string, string]> = {
    connect: ['Connect', 'ربط'],
    brief: ['Brief', 'موجز'],
    investigate: ['Investigate', 'تحقيق'],
    playbook: ['Playbook', 'خطة النمو'],
    predict: ['Predict', 'توقع'],
    produce: ['Produce', 'إنتاج'],
    review: ['Review', 'مراجعة'],
    schedule: ['Schedule', 'جدولة'],
    publish: ['Publish', 'نشر'],
    failed: ['Failed', 'فشل'],
  };
  const [en, ar] = labels[stage] ?? [stage, stage];
  return isAr ? ar : en;
};
