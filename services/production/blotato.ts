/**
 * Blotato multi-platform schedule stub.
 * Persists schedule intent locally until a real Blotato API key is configured.
 */

export type BlotatoPlatform = 'instagram' | 'threads' | 'tiktok' | 'x' | 'youtube_shorts';

export interface BlotatoScheduleDraft {
  id: string;
  taskId: string;
  caption: string;
  platforms: BlotatoPlatform[];
  scheduledAt: string;
  status: 'draft' | 'queued' | 'sent';
  note?: string;
}

const LS_BLOTATO = 'creativeos.blotatoSchedules';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listSchedules = (): BlotatoScheduleDraft[] => {
  try {
    const raw = localStorage.getItem(LS_BLOTATO);
    if (!raw) return [];
    return JSON.parse(raw) as BlotatoScheduleDraft[];
  } catch {
    return [];
  }
};

export const scheduleToBlotato = (
  taskId: string,
  caption: string,
  platforms: BlotatoPlatform[],
  scheduledAt: string
): BlotatoScheduleDraft => {
  const draft: BlotatoScheduleDraft = {
    id: crypto.randomUUID?.() ?? `blt-${Date.now()}`,
    taskId,
    caption,
    platforms,
    scheduledAt,
    status: 'queued',
    note: 'Stub — connect Blotato API in Settings when available. Draft saved locally.',
  };
  const list = [draft, ...listSchedules()];
  localStorage.setItem(LS_BLOTATO, JSON.stringify(list));
  emit();
  return draft;
};

export const BLOTATO_PLATFORMS: { id: BlotatoPlatform; label: string; labelAr: string }[] = [
  { id: 'instagram', label: 'Instagram', labelAr: 'إنستغرام' },
  { id: 'threads', label: 'Threads', labelAr: 'Threads' },
  { id: 'tiktok', label: 'TikTok', labelAr: 'TikTok' },
  { id: 'x', label: 'X', labelAr: 'X' },
  { id: 'youtube_shorts', label: 'YouTube Shorts', labelAr: 'يوتيوب شورتس' },
];
