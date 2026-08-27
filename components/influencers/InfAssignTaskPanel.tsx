import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { InfluencerPersona } from '../../services/influencers/types';
import { createTask, updateTask, updateTaskStatus } from '../../services/influencers/tasks';
import { generateCarousel, generateYouTube } from '../../services/production/carouselFactory';
import Spinner from '../Spinner';

interface InfAssignTaskPanelProps {
  influencers: InfluencerPersona[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  initialBrief?: string;
  onClose: () => void;
  onTaskCreated: (taskId: string) => void;
  onRefresh: () => void;
}

const InfAssignTaskPanel: React.FC<InfAssignTaskPanelProps> = ({
  influencers, selectedId, onSelect, initialBrief = '', onClose, onTaskCreated, onRefresh,
}) => {
  const { t } = useI18n();
  const [brief, setBrief] = useState(initialBrief);
  const [taskType, setTaskType] = useState<'carousel' | 'youtube'>('carousel');
  const [isShort, setIsShort] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = influencers.find((i) => i.id === selectedId);

  const run = async () => {
    if (!selected || !brief.trim()) return;
    setGenerating(true);
    setError(null);
    const task = createTask(selected.id, taskType === 'carousel' ? 'carousel' : 'youtube', brief.trim());
    updateTaskStatus(task.id, 'generating');
    try {
      if (taskType === 'carousel') {
        const { result, source, error: err } = await generateCarousel(selected, brief.trim());
        updateTask(task.id, { result, status: 'review', generatedBy: source, error: err });
      } else {
        const { result, source, error: err } = await generateYouTube(selected, brief.trim(), isShort);
        updateTask(task.id, { result, status: 'review', generatedBy: source, error: err });
      }
      onTaskCreated(task.id);
      onRefresh();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'));
      updateTaskStatus(task.id, 'failed');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="p-5 border-b border-gray-800 flex justify-between items-center">
          <h2 className="text-white font-bold">{t('inf.addNews')}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-gray-400 text-xs block mb-1">{t('inf.task.influencer')}</label>
            <select
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none"
              value={selectedId ?? ''}
              onChange={(e) => onSelect(e.target.value || '')}
            >
              <option value="">—</option>
              {influencers.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            {(['carousel', 'youtube'] as const).map((tp) => (
              <button
                key={tp}
                onClick={() => setTaskType(tp)}
                className={`flex-1 py-2 rounded-full text-sm border transition ${
                  taskType === tp
                    ? 'border-orange-600 bg-orange-900/30 text-orange-300'
                    : 'border-gray-700 text-gray-500'
                }`}
              >
                {tp === 'carousel' ? t('inf.task.carousel') : 'YouTube'}
              </button>
            ))}
          </div>

          {taskType === 'youtube' && (
            <label className="flex items-center gap-2 text-sm text-gray-400">
              <input type="checkbox" checked={isShort} onChange={(e) => setIsShort(e.target.checked)} className="accent-orange-500" />
              YouTube Short
            </label>
          )}

          <textarea
            className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm h-32 focus:border-orange-500 focus:outline-none text-right"
            placeholder={t('inf.task.briefPlaceholder')}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
          />

          {error && <p className="text-red-400 text-xs">{error}</p>}

          <button
            onClick={run}
            disabled={!selected || !brief.trim() || generating}
            className="w-full py-3 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-orange-900/30"
          >
            {generating && <Spinner className="w-4 h-4" />}
            {generating ? t('inf.task.generating') : t('inf.task.run')}
          </button>
          <p className="text-gray-600 text-xs text-center">{t('inf.task.copilotNote')}</p>
        </div>
      </div>
    </div>
  );
};

export default InfAssignTaskPanel;
