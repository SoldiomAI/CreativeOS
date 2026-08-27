import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { ProductionTask, CarouselResult, VideoProductionResult } from '../../services/influencers/types';
import { drawSlideThumb, SLIDE_ROLE_LABELS, exportCarouselZip, downloadCaption } from '../../services/production/exportSlides';
import { updateTaskStatus } from '../../services/influencers/tasks';
import InfSlideEditorModal from './InfSlideEditorModal';
import InfGapProposalCard from './InfGapProposalCard';
import InfToolRegistryPanel from './InfToolRegistryPanel';

type DetailTab = 'overview' | 'points' | 'cards' | 'design' | 'audio' | 'publish';

interface InfReviewBoardProps {
  task: ProductionTask;
  onRefresh: () => void;
  onSchedule: () => void;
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

const InfReviewBoard: React.FC<InfReviewBoardProps> = ({ task, onRefresh, onSchedule }) => {
  const { t } = useI18n();
  const result = task.result;
  const carousel = isCarousel(result) ? result : undefined;
  const video = isVideo(result) ? result : undefined;
  const [tab, setTab] = useState<DetailTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorIdx, setEditorIdx] = useState(0);

  if (!carousel?.slides?.length && !video?.shotList?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p>{t('inf.review.empty')}</p>
        <p className="text-sm mt-2">{t('inf.addNews')}</p>
      </div>
    );
  }

  const title = carousel?.title ?? video?.title ?? task.brief;
  const formatLabel = carousel ? 'Carousel' : video?.isShort ? 'Short / Reel' : 'YouTube';

  const openEditor = (idx: number) => {
    setEditorIdx(idx);
    setEditorOpen(true);
  };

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
              {video?.renderStatus && (
                <span className={`text-xs px-3 py-1 rounded-full border ${
                  video.renderStatus === 'ffmpeg' ? 'border-emerald-700 text-emerald-400' : 'border-amber-700 text-amber-400'
                }`}>
                  {video.renderStatus === 'ffmpeg' ? 'ffmpeg' : t('video.stubRender')}
                </span>
              )}
              <span className={`text-xs px-3 py-1 rounded-full border ${
                task.generatedBy === 'copilot'
                  ? 'border-orange-700/60 text-orange-400 bg-orange-900/20'
                  : 'border-amber-700/60 text-amber-400 bg-amber-900/20'
              }`}>
                {task.generatedBy === 'copilot' ? 'Copilot CLI' : t('inf.fallbackLabel')}
              </span>
            </div>
          </div>
          {carousel && (
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => { updateTaskStatus(task.id, 'scheduled'); onSchedule(); onRefresh(); }}
                className="px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition"
              >
                {t('inf.approveSchedule')}
              </button>
              <button
                onClick={() => exportCarouselZip(carousel, task.id.slice(0, 8))}
                className="px-4 py-2 rounded-full border border-orange-700 text-orange-400 text-sm"
              >
                {t('inf.exportPublish')}
              </button>
            </div>
          )}
        </div>

        {carousel && (
          <div className="flex gap-1 overflow-x-auto border-b border-gray-800 pb-0">
            {([
              ['overview', t('inf.tab.overview')],
              ['points', t('inf.tab.points')],
              ['cards', t('inf.tab.cards')],
              ['design', t('inf.tab.design')],
              ['audio', t('inf.tab.audio')],
              ['publish', t('inf.tab.publish')],
            ] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)}
                className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px ${
                  tab === id ? 'border-orange-500 text-orange-400' : 'border-transparent text-gray-500'
                }`}>{label}</button>
            ))}
          </div>
        )}
      </div>

      {video && (
        <div className="space-y-4">
          <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 space-y-3 text-sm">
            <p className="text-gray-500 text-xs">{t('video.thumbnailTitle')}</p>
            <p className="text-orange-300 font-bold">{video.thumbnailTitle}</p>
            <p className="text-gray-500 text-xs mt-2">{t('video.voiceover')}</p>
            <p className="text-gray-300 whitespace-pre-wrap text-right">{video.voiceoverText}</p>
            <p className="text-gray-500 text-xs">{t('video.shotList')}</p>
            {video.shotList.map((shot, i) => (
              <div key={shot.id} className="border-t border-gray-800 pt-2 text-xs">
                <span className="text-orange-400">{i + 1}. {shot.durationSec}s</span>
                <p className="text-white">{shot.visual}</p>
                <p className="text-gray-400">{shot.onScreenText}</p>
                <p className="text-gray-500">{shot.voiceover}</p>
              </div>
            ))}
            <p className="text-gray-500 text-xs">{t('playbook.hashtags')}</p>
            <p className="text-gray-300">{video.hashtags.join(' ')}</p>
            {video.renderNote && (
              <p className="text-amber-500/80 text-xs">{video.renderNote}</p>
            )}
          </div>
        </div>
      )}

      {carousel && (tab === 'overview' || tab === 'cards' || tab === 'design') && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-4">
          <div className="flex gap-4 overflow-x-auto pb-3">
            {carousel.slides.map((slide, i) => (
              <button key={slide.id} onClick={() => openEditor(i)} className="shrink-0 text-center">
                <div className="w-[180px] aspect-[4/5] bg-white rounded-xl overflow-hidden border-2 border-transparent hover:border-orange-500">
                  <img src={drawSlideThumb(slide, i, carousel.slides.length)} alt="" className="w-full h-full object-cover" />
                </div>
                <p className="text-white text-xs mt-2 truncate max-w-[180px]">{slide.hero}</p>
                <p className="text-gray-500 text-[10px]">{SLIDE_ROLE_LABELS[i]}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {carousel && tab === 'points' && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 space-y-3">
          {carousel.points.map((p, i) => (
            <div key={i} className="flex gap-3"><span className="text-orange-400 font-bold">{i + 1}</span><p className="text-gray-200 text-sm">{p}</p></div>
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
