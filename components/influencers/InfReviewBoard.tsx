import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { ProductionTask, CarouselResult, YouTubeResult, VideoProductionResult } from '../../services/influencers/types';
import { getInfluencer } from '../../services/influencers/registry';
import { drawSlideThumb, SLIDE_ROLE_LABELS, exportCarouselZip, downloadCaption } from '../../services/production/exportSlides';
import {
  approveReview, scheduleProductionTask, publishProductionTask, exportProductionTask, regenerateTask,
} from '../../services/production/productionPipeline';
import { handoffContentBundle, getMediaOsUrl, type HandoffResult } from '../../services/production/mediaOsBridge';
import InfSlideEditorModal from './InfSlideEditorModal';
import InfGapProposalCard from './InfGapProposalCard';
import InfToolRegistryPanel from './InfToolRegistryPanel';

type DetailTab = 'overview' | 'points' | 'cards' | 'design' | 'audio' | 'publish';

interface InfReviewBoardProps {
  task: ProductionTask;
  canLivePublish: boolean;
  onRefresh: () => void;
}

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    review: 'bg-emerald-900/40 text-emerald-400 border-emerald-800/50',
    scheduled: 'bg-blue-900/40 text-blue-400 border-blue-800/50',
    published: 'bg-gray-700/60 text-gray-300 border-gray-600',
    generating: 'bg-amber-900/40 text-amber-400 border-amber-800/50',
  };
  return map[status] ?? 'bg-gray-800 text-gray-400 border-gray-700';
};

const isCarousel = (r: ProductionTask['result']): r is CarouselResult =>
  !!r && 'slides' in r && Array.isArray((r as CarouselResult).slides);

const isVideo = (r: ProductionTask['result']): r is VideoProductionResult =>
  !!r && 'shotList' in r;

// A raw YouTube package (title/script/description/tags) — no shot list, no slides.
const isYouTube = (r: ProductionTask['result']): r is YouTubeResult =>
  !!r && 'script' in r && !('shotList' in r) && !('slides' in r);

const InfReviewBoard: React.FC<InfReviewBoardProps> = ({ task, canLivePublish, onRefresh }) => {
  const { t } = useI18n();
  const result = task.result;
  const carousel = isCarousel(result) ? result : undefined;
  const video = isVideo(result) ? result : undefined;
  const youtube = isYouTube(result) ? result : undefined;
  const [tab, setTab] = useState<DetailTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorIdx, setEditorIdx] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [handoff, setHandoff] = useState<HandoffResult | null>(null);
  const [handoffBusy, setHandoffBusy] = useState(false);

  // Fallback content is on HOLD: it can be inspected and regenerated, but
  // never approved, scheduled, published, or exported (review blocker #6).
  const onHold = task.generatedBy === 'fallback';

  const atReview = task.jobStage === 'review' && !task.reviewApproved;
  const atSchedule = !!task.reviewApproved && task.jobStage === 'schedule';
  const atPublish = task.status === 'scheduled' || task.jobStage === 'publish';

  const runAction = (fn: () => { error?: string }) => {
    setActionError(fn().error ?? null);
    onRefresh();
  };

  const handleApprove = () => runAction(() => approveReview(task.id));
  const handleSchedule = () => runAction(() => scheduleProductionTask(task.id));
  const handlePublish = () => runAction(() => publishProductionTask(task.id));
  const handleExport = () => runAction(() => {
    const res = exportProductionTask(task.id);
    if (!res.error && carousel) exportCarouselZip(carousel, task.id.slice(0, 8));
    return res;
  });

  const handleRegenerate = async () => {
    setRegenerating(true);
    setActionError(null);
    const res = await regenerateTask(task.id);
    setActionError(res.error ?? null);
    setRegenerating(false);
    onRefresh();
  };

  const handleHandoff = async () => {
    setHandoffBusy(true);
    setHandoff(null);
    const persona = getInfluencer(task.influencerId);
    const res = await handoffContentBundle(task, persona ?? undefined);
    setHandoff(res);
    setHandoffBusy(false);
    onRefresh();
  };

  if (!carousel && !video && !youtube) {
    const generating = task.status === 'generating' || task.status === 'queued';
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p>{generating ? t('inf.review.generating') : t('inf.review.empty')}</p>
        {generating && <div className="mt-3 w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />}
      </div>
    );
  }

  const title = carousel?.title ?? video?.title ?? youtube?.title ?? task.brief;
  const formatLabel = carousel
    ? 'Carousel'
    : (video ?? youtube)?.isShort ? 'Short / Reel' : 'YouTube';
  const receipt = task.bundleHandoff;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl md:text-2xl font-bold text-white leading-snug">{title}</h2>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className={`text-xs px-3 py-1 rounded-full border ${statusBadge(task.status)}`}>
                {task.status === 'review' ? t('inf.review.pending') : task.status}
              </span>
              <span className="text-xs px-3 py-1 rounded-full border border-gray-700 text-gray-400">{formatLabel}</span>
              {task.jobStage && (
                <span className="text-xs px-3 py-1 rounded-full border border-orange-800/50 text-orange-400">{task.jobStage}</span>
              )}
              {onHold && (
                <span className="text-xs px-3 py-1 rounded-full border border-amber-600 bg-amber-900/40 text-amber-300 font-bold">
                  {t('inf.hold.badge')}
                </span>
              )}
              {receipt && (
                <span className={`text-xs px-3 py-1 rounded-full border ${receipt.ready
                  ? 'border-emerald-700 text-emerald-400'
                  : 'border-amber-700 text-amber-400'}`}>
                  Media OS: {receipt.state} · {receipt.itemId.slice(0, 8)}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="flex gap-2 flex-wrap">
              {onHold ? (
                <button onClick={handleRegenerate} disabled={regenerating}
                  className="px-4 py-2 rounded-full bg-amber-600 text-white text-sm font-bold disabled:opacity-50">
                  {regenerating ? t('inf.hold.regenerating') : t('inf.hold.regenerate')}
                </button>
              ) : (
                <>
                  {atReview && (
                    <button onClick={handleApprove} className="px-4 py-2 rounded-full bg-orange-600 text-white text-sm font-bold">
                      {t('prod.approveReview')}
                    </button>
                  )}
                  {atSchedule && (
                    <button onClick={handleSchedule} className="px-4 py-2 rounded-full bg-blue-600 text-white text-sm font-bold">
                      {t('prod.schedule')}
                    </button>
                  )}
                  {atPublish && canLivePublish && (
                    <button onClick={handlePublish} className="px-4 py-2 rounded-full bg-emerald-600 text-white text-sm font-bold">
                      {t('prod.publishLive')}
                    </button>
                  )}
                  {(atPublish || atSchedule || task.status === 'published') && (
                    <button onClick={handleExport} className="px-4 py-2 rounded-full border border-orange-700 text-orange-400 text-sm">
                      {t('prod.exportZip')}
                    </button>
                  )}
                </>
              )}
              <button onClick={handleHandoff} disabled={handoffBusy}
                className="px-4 py-2 rounded-full border border-purple-700 text-purple-300 text-sm disabled:opacity-50"
                title={getMediaOsUrl()}>
                {handoffBusy ? t('inf.bundle.sending') : t('inf.bundle.send')}
              </button>
            </div>
            {onHold && <p className="text-amber-400 text-xs max-w-xs">{t('inf.hold.hint')}</p>}
            {actionError && <p className="text-red-400 text-xs max-w-xs">{actionError}</p>}
            {!canLivePublish && atPublish && !onHold && (
              <p className="text-gray-600 text-[10px]">{t('prod.exportOnlyHint')}</p>
            )}
            {handoff && (
              <div className={`text-xs rounded-xl border px-3 py-2 max-w-xs ${handoff.ok
                ? (handoff.ready ? 'border-emerald-800 text-emerald-300 bg-emerald-950/40' : 'border-amber-800 text-amber-300 bg-amber-950/40')
                : 'border-red-800 text-red-300 bg-red-950/40'}`}>
                {handoff.ok ? (
                  <>
                    <p className="font-bold">{t('inf.bundle.sent')} · {handoff.itemId?.slice(0, 8)} · {handoff.state}</p>
                    {handoff.holdReasons.length > 0 && (
                      <p className="mt-1">{t('inf.bundle.holds')}: {handoff.holdReasons.join(', ')}</p>
                    )}
                    {handoff.warnings.length > 0 && (
                      <p className="mt-1 text-gray-400">⚠ {handoff.warnings.slice(0, 4).join(', ')}{handoff.warnings.length > 4 ? '…' : ''}</p>
                    )}
                  </>
                ) : (
                  <p>{t('inf.bundle.error')}: {handoff.error}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {carousel && (
          <div className="flex gap-1 overflow-x-auto border-b border-gray-800 pb-0">
            {(['overview', 'points', 'cards', 'publish'] as const).map((id) => (
              <button key={id} onClick={() => setTab(id)}
                className={`px-4 py-2 text-sm border-b-2 -mb-px ${tab === id ? 'border-orange-500 text-orange-400' : 'border-transparent text-gray-500'}`}>
                {t(`inf.tab.${id}` as 'inf.tab.overview')}
              </button>
            ))}
          </div>
        )}
      </div>

      {video && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 space-y-3 text-sm">
          <p className="text-orange-300 font-bold">{video.thumbnailTitle}</p>
          <p className="text-gray-300 whitespace-pre-wrap text-right">{video.voiceoverText}</p>
          {video.shotList.map((shot, i) => (
            <div key={shot.id} className="border-t border-gray-800 pt-2 text-xs">
              <span className="text-orange-400">{i + 1}. {shot.durationSec}s</span> — {shot.visual}
            </div>
          ))}
        </div>
      )}

      {youtube && !video && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 space-y-4 text-sm">
          <div>
            <p className="text-gray-500 text-xs mb-1">{t('inf.yt.script')}</p>
            <p className="text-gray-200 whitespace-pre-wrap text-right bg-gray-950 rounded-xl p-4">{youtube.script}</p>
          </div>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <p className="text-gray-500 text-xs">{t('inf.yt.description')}</p>
              <button onClick={() => downloadCaption(youtube.description)} className="text-orange-400 text-xs">
                {t('inf.exportCaption')}
              </button>
            </div>
            <p className="text-gray-300 whitespace-pre-wrap text-right bg-gray-950 rounded-xl p-4">{youtube.description}</p>
          </div>
          {youtube.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {youtube.tags.map((tag) => (
                <span key={tag} className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-400">#{tag}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {carousel && (tab === 'overview' || tab === 'cards') && (
        <div className="flex gap-4 overflow-x-auto p-4 bg-gray-900/50 border border-gray-800 rounded-2xl">
          {carousel.slides.map((slide, i) => (
            <button key={slide.id} onClick={() => { setEditorIdx(i); setEditorOpen(true); }} className="shrink-0">
              <img src={drawSlideThumb(slide, i, carousel.slides.length)} alt="" className="w-[160px] aspect-[4/5] rounded-xl" />
              <p className="text-white text-xs mt-1">{slide.hero}</p>
            </button>
          ))}
        </div>
      )}

      {carousel && (tab === 'overview' || tab === 'publish') && (
        <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
          <button onClick={() => downloadCaption(carousel.caption)} className="text-orange-400 text-xs mb-2">{t('inf.exportCaption')}</button>
          <div className="bg-gray-950 rounded-xl p-4 text-gray-300 text-sm whitespace-pre-wrap text-right">{carousel.caption}</div>
        </div>
      )}

      <InfToolRegistryPanel orchestratorLog={task.orchestratorLog} compact />
      {task.gapProposals && task.gapProposals.length > 0 && (
        <InfGapProposalCard proposals={task.gapProposals} taskId={task.id} onRefresh={onRefresh} />
      )}

      {editorOpen && carousel && (
        <InfSlideEditorModal
          taskId={task.id}
          slide={carousel.slides[editorIdx]}
          slideIndex={editorIdx}
          total={carousel.slides.length}
          caption={carousel.caption}
          onClose={() => { setEditorOpen(false); onRefresh(); }}
        />
      )}
    </div>
  );
};

export default InfReviewBoard;
