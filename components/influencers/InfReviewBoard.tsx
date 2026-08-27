import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { ProductionTask, CarouselResult } from '../../services/influencers/types';
import { drawSlideThumb, SLIDE_ROLE_LABELS, exportCarouselZip, downloadCaption } from '../../services/production/exportSlides';
import { updateTaskStatus } from '../../services/influencers/tasks';
import InfSlideEditorModal from './InfSlideEditorModal';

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

const InfReviewBoard: React.FC<InfReviewBoardProps> = ({ task, onRefresh, onSchedule }) => {
  const { t } = useI18n();
  const result = task.result as CarouselResult | undefined;
  const [tab, setTab] = useState<DetailTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorIdx, setEditorIdx] = useState(0);

  if (!result?.slides?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p>{t('inf.review.empty')}</p>
        <p className="text-sm mt-2">{t('inf.addNews')}</p>
      </div>
    );
  }

  const openEditor = (idx: number) => {
    setEditorIdx(idx);
    setEditorOpen(true);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Content header */}
      <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl md:text-2xl font-bold text-white leading-snug">
              {result.title}
            </h2>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className={`text-xs px-3 py-1 rounded-full border ${statusBadge(task.status)}`}>
                {task.status === 'review' ? t('inf.review.pending') : task.status}
              </span>
              <span className="text-xs px-3 py-1 rounded-full border border-gray-700 text-gray-400">Carousel</span>
              <span className={`text-xs px-3 py-1 rounded-full border ${
                task.generatedBy === 'copilot'
                  ? 'border-orange-700/60 text-orange-400 bg-orange-900/20'
                  : 'border-amber-700/60 text-amber-400 bg-amber-900/20'
              }`}>
                {task.generatedBy === 'copilot' ? 'Copilot CLI' : t('inf.fallbackLabel')}
              </span>
              <span className="text-xs px-3 py-1 rounded-full border border-emerald-800/50 text-emerald-400">
                {new Date(task.updatedAt).toLocaleDateString('ar-KW')}
              </span>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => { updateTaskStatus(task.id, 'scheduled'); onSchedule(); onRefresh(); }}
              className="px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition shadow-lg shadow-orange-900/30"
            >
              {t('inf.approveSchedule')}
            </button>
            <button
              onClick={() => exportCarouselZip(result, task.id.slice(0, 8))}
              className="px-4 py-2 rounded-full border border-orange-700 text-orange-400 hover:bg-orange-900/20 text-sm font-medium transition"
            >
              {t('inf.exportPublish')}
            </button>
          </div>
        </div>

        {/* Detail tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-gray-800 pb-0">
          {([
            ['overview', t('inf.tab.overview')],
            ['points', t('inf.tab.points')],
            ['cards', t('inf.tab.cards')],
            ['design', t('inf.tab.design')],
            ['audio', t('inf.tab.audio')],
            ['publish', t('inf.tab.publish')],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 transition -mb-px ${
                tab === id
                  ? 'border-orange-500 text-orange-400 font-medium'
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 7-slide horizontal strip */}
      {(tab === 'overview' || tab === 'cards' || tab === 'design') && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-4">
          <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory">
            {result.slides.map((slide, i) => (
              <button
                key={slide.id}
                onClick={() => openEditor(i)}
                className="snap-start shrink-0 group text-center"
              >
                <div className="w-[180px] md:w-[200px] aspect-[4/5] bg-white rounded-xl overflow-hidden shadow-xl border-2 border-transparent group-hover:border-orange-500 transition relative">
                  <img
                    src={drawSlideThumb(slide, i, result.slides.length)}
                    alt={`slide ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 right-2 w-5 h-5 bg-orange-500 rounded-full" />
                </div>
                <p className="text-white text-xs font-medium mt-2 max-w-[200px] truncate">{slide.hero || slide.line1}</p>
                <p className="text-gray-500 text-[10px]">{SLIDE_ROLE_LABELS[i] ?? `شريحة ${i + 1}`}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Points tab */}
      {tab === 'points' && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5 space-y-3">
          {result.points.map((p, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="w-8 h-8 rounded-full bg-orange-900/40 text-orange-400 flex items-center justify-center text-sm font-bold shrink-0">
                {i + 1}
              </span>
              <p className="text-gray-200 text-sm leading-relaxed">{p}</p>
            </div>
          ))}
        </div>
      )}

      {/* Caption editor */}
      {(tab === 'overview' || tab === 'publish') && (
        <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-white font-bold text-sm">{t('inf.caption')}</h3>
            <button
              onClick={() => downloadCaption(result.caption)}
              className="text-orange-400 text-xs hover:text-orange-300"
            >
              {t('inf.exportCaption')}
            </button>
          </div>
          <div className="bg-gray-950/80 border border-gray-800 rounded-xl p-4 text-gray-300 text-sm leading-relaxed whitespace-pre-wrap text-right rtl:text-right max-h-64 overflow-y-auto">
            {result.caption}
          </div>
          {result.hook && (
            <p className="text-orange-400 text-sm mt-3 font-medium">{result.hook}</p>
          )}
        </div>
      )}

      {tab === 'audio' && (
        <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-8 text-center text-gray-500">
          <p className="text-white font-medium mb-2">{t('inf.tab.audio')}</p>
          <p className="text-sm">{t('inf.audioStub')}</p>
          <button className="mt-4 px-4 py-2 rounded-full border border-orange-700 text-orange-400 text-sm hover:bg-orange-900/20">
            {t('inf.requestCover')}
          </button>
        </div>
      )}

      {editorOpen && (
        <InfSlideEditorModal
          taskId={task.id}
          slide={result.slides[editorIdx]}
          slideIndex={editorIdx}
          total={result.slides.length}
          caption={result.caption}
          onClose={() => { setEditorOpen(false); onRefresh(); }}
        />
      )}
    </div>
  );
};

export default InfReviewBoard;
