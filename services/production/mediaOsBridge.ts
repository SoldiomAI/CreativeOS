/**
 * Media OS bridge — ONE BRAIN, TWO SURFACES.
 *
 * CreativeOS is a creative console, not publication truth. Every reviewed
 * task is packaged as a `content_bundle_v1` and handed to the Media OS brain
 * (soldiom-instagram-os) at POST /api/bridge/content-bundle. The brain always
 * accepts the bundle as a draft, returns hold_reasons/warnings, and keeps
 * publication authority: PUBLISHED_CONFIRMED only ever comes from a
 * Metricool/native provider receipt — never from this console.
 *
 * Contract source of truth: GET {MEDIA_OS_URL}/api/bridge/contract
 */

import type {
  ProductionTask, InfluencerPersona, CarouselResult, YouTubeResult, VideoProductionResult,
  BundleHandoffReceipt,
} from '../influencers/types';
import { updateTask } from '../influencers/tasks';

const DEFAULT_MEDIA_OS = 'http://127.0.0.1:8000';
const LS_KEY = 'creativeos.mediaOsUrl';

/** Verbatim visible-disclosure line required by the brain's validator. */
export const VISIBLE_AI_DISCLOSURE = '🤖 تم إنتاج هذا المحتوى بمساعدة الذكاء الاصطناعي.';
export const VOICE_AI_DISCLOSURE = '🎙️ التعليق الصوتي مولّد بالذكاء الاصطناعي.';

export const getMediaOsUrl = (): string => {
  try {
    const stored = localStorage.getItem(LS_KEY);
    if (stored?.trim()) return stored.trim().replace(/\/+$/, '');
  } catch { /* default */ }
  return DEFAULT_MEDIA_OS;
};

export const setMediaOsUrl = (url: string): void => {
  localStorage.setItem(LS_KEY, url.trim());
  window.dispatchEvent(new CustomEvent('creativeos:config-changed'));
};

const isCarousel = (r: ProductionTask['result']): r is CarouselResult =>
  !!r && 'slides' in r;
const isVideo = (r: ProductionTask['result']): r is VideoProductionResult =>
  !!r && 'shotList' in r;
const isYouTube = (r: ProductionTask['result']): r is YouTubeResult =>
  !!r && 'script' in r && !('shotList' in r) && !('slides' in r);

/**
 * Assemble the fullest `content_bundle_v1` this console can produce from a
 * task. Sections the task didn't generate are omitted — the brain converts
 * missing core sections to holds and missing v1.1 sections to warnings, which
 * the UI surfaces verbatim. Nothing is fabricated to look complete.
 */
export const buildContentBundle = (
  task: ProductionTask,
  persona?: InfluencerPersona
): Record<string, unknown> => {
  const r = task.result;
  const carousel = isCarousel(r) ? r : undefined;
  const video = isVideo(r) ? r : undefined;
  const youtube = isYouTube(r) ? r : video;
  const generatedBy = task.generatedBy ?? 'fallback';

  const hook = carousel?.hook || video?.thumbnailTitle || youtube?.title || '';
  const script = carousel
    ? [carousel.title, ...carousel.points].filter(Boolean).join('\n')
    : (video?.script ?? youtube?.script ?? '');

  const bundle: Record<string, unknown> = {
    contract: 'content_bundle_v1',
    generatedBy,
    canonicalMaster: {
      topic: task.brief,
      hook,
      script,
      coverHook: hook,
      generatedBy,
    },
    disclosure: {
      visible: [VISIBLE_AI_DISCLOSURE],
      voice: [VOICE_AI_DISCLOSURE],
    },
    lineage: {
      console: 'creativeos',
      taskId: task.id,
      taskType: task.type,
      influencerId: task.influencerId,
      accountId: task.accountId ?? null,
      persona: persona?.name ?? null,
      jobId: task.jobId ?? null,
    },
  };

  if (carousel) {
    bundle.instagram = {
      generatedBy,
      reelCaption: carousel.caption,
      hashtags: (carousel.caption.match(/#[^\s#]+/g) ?? []),
      carousel: {
        slides: carousel.slides.map((s) => ({
          id: s.id, intro: s.intro, line1: s.line1, hero: s.hero, line2: s.line2, badge: s.badge,
        })),
      },
    };
  }

  if (youtube) {
    bundle.youtube = {
      generatedBy,
      title: youtube.title,
      script: youtube.script,
      description: youtube.description,
      isShort: youtube.isShort,
      tags: youtube.tags,
    };
  }

  if (video) {
    bundle.shotList = video.shotList.map((s) => ({
      id: s.id, durationSec: s.durationSec, visual: s.visual,
      onScreenText: s.onScreenText, voiceover: s.voiceover,
    }));
    if (video.renderStatus === 'ffmpeg') {
      bundle.masterAsset = { kind: 'video', renderStatus: video.renderStatus, note: video.renderNote ?? '' };
    }
    if (video.viralityPredictionUsed) {
      bundle.predictedPerformance = { ...video.viralityPredictionUsed };
    }
  }

  return bundle;
};

export interface HandoffResult {
  ok: boolean;
  itemId?: string;
  state?: string;
  ready?: boolean;
  holdReasons: string[];
  warnings: string[];
  error?: string;
}

/**
 * POST the bundle to the brain. Failures are reported verbatim — the console
 * never fakes acceptance. On success the receipt is persisted on the task.
 */
export const handoffContentBundle = async (
  task: ProductionTask,
  persona?: InfluencerPersona,
  note?: string
): Promise<HandoffResult> => {
  const bundle = buildContentBundle(task, persona);
  const source = task.generatedBy === 'copilot' ? 'copilot' : 'fallback';
  try {
    const res = await fetch(`${getMediaOsUrl()}/api/bridge/content-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bundle,
        source,
        console: 'creativeos',
        parent_id: task.bundleHandoff?.itemId ?? '',
        note: note ?? `CreativeOS task ${task.id} (${task.type})`,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => null) as Record<string, unknown> | null;
    if (!res.ok || !data?.accepted) {
      const detail = (data as { detail?: string } | null)?.detail;
      return {
        ok: false,
        holdReasons: [],
        warnings: [],
        error: detail ?? `Media OS returned ${res.status}`,
      };
    }
    const validation = (data.validation ?? {}) as {
      ready?: boolean; hold_reasons?: string[]; warnings?: string[];
    };
    const receipt: BundleHandoffReceipt = {
      itemId: String(data.item_id ?? ''),
      state: String(data.state ?? 'draft'),
      ready: !!validation.ready,
      holdReasons: validation.hold_reasons ?? [],
      warnings: validation.warnings ?? [],
      at: new Date().toISOString(),
    };
    updateTask(task.id, { bundleHandoff: receipt });
    return {
      ok: true,
      itemId: receipt.itemId,
      state: receipt.state,
      ready: receipt.ready,
      holdReasons: receipt.holdReasons,
      warnings: receipt.warnings,
    };
  } catch (err) {
    return {
      ok: false,
      holdReasons: [],
      warnings: [],
      error: err instanceof Error
        ? `Media OS unreachable at ${getMediaOsUrl()} — ${err.message}`
        : 'Media OS unreachable',
    };
  }
};
