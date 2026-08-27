import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { ProductionTask, CarouselResult, VideoProductionResult } from '../../services/influencers/types';
import { drawSlideThumb, SLIDE_ROLE_LABELS, exportCarouselZip, downloadCaption } from '../../services/production/exportSlides';
import {
  approveReview, scheduleProductionTask, publishProductionTask, exportProductionTask,
} from '../../services/production/productionPipeline';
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

const InfReviewBoard: React.FC<InfReviewBoardProps> = ({ task, canLivePublish, onRefresh }) => {
  const { t } = useI18n();
  const result = task.result;
  const carousel = isCarousel(result) ? result : undefined;
  const video = isVideo(result) ? result : undefined;
  const [tab, setTab] = useState<DetailTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorIdx, setEditorIdx] = useState(0);
  const [publishError, setPublishError] = useState<string | null>(null);

  const atReview = task.jobStage === 'review' && !task.reviewApproved;
  const atSchedule = !!task.reviewApproved && task.jobStage === 'schedule';
  const atPublish = task.status === 'scheduled' || task.jobStage === 'publish';

  const handleApprove = () => { approveReview(task.id); onRefresh(); };
  const handleSchedule = () => { scheduleProductionTask(task.id); onRefresh(); };
  const handlePublish = () => {
    const { error } = publishProductionTask(task.id);
    if (error) setPublishError(error);
    onRefresh();
  };
  const handleExport = () => {
    if (carousel) exportCarouselZip(carousel, task.id.slice(0, 8));
    exportProductionTask(task.id);
    onRefresh();
  };

  if (!carousel?.slides?.length && !video?.shotList?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p>{t('inf.review.empty')}</p>
      </div>
    );
  }

  const title = carousel?.title ?? video?.title ?? task.brief;
  const formatLabel = carousel ? 'Carousel' : video?.isShort ? 'Short / Reel' : 'YouTube';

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
            </div>
          </div>
          <div className="flex flex-col gap-2 w-full sm:w-auto">
            <div className="flex gap-2 flex-wrap">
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
            </div>
            {publishError && <p className="text-red-400 text-xs">{publishError}</p>}
            {!canLivePublish && atPublish && (
              <p className="text-gray-600 text-[10px]">{t('prod.exportOnlyHint')}</p>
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
