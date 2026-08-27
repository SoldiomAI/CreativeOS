import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { NewsSource } from '../../services/influencers/types';
import { addSource, removeSource, fetchSourceNow } from '../../services/production/newsSources';
import { createTask, updateTask, updateTaskStatus } from '../../services/influencers/tasks';
import { generateCarousel } from '../../services/production/carouselFactory';
import { getInfluencer } from '../../services/influencers/registry';
import Spinner from '../Spinner';

interface InfSourcesViewProps {
  sources: NewsSource[];
  selectedInfluencerId: string | null;
  onRefresh: () => void;
  onTaskCreated: (taskId: string) => void;
}

const InfSourcesView: React.FC<InfSourcesViewProps> = ({
  sources, selectedInfluencerId, onRefresh, onTaskCreated,
}) => {
  const { t } = useI18n();
  const [checking, setChecking] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  const checkSource = async (source: NewsSource) => {
    const persona = selectedInfluencerId ? getInfluencer(selectedInfluencerId) : null;
    if (!persona) return;
    setChecking(source.id);
    try {
      const updated = await fetchSourceNow(source);
      onRefresh();
      const brief = updated.lastHeadline ?? source.name;
      const task = createTask(persona.id, 'carousel', brief, source.id);
      updateTaskStatus(task.id, 'generating');
      const { result, source: genSrc, error } = await generateCarousel(persona, brief, updated.lastHeadline);
      updateTask(task.id, { result, status: 'review', generatedBy: genSrc, error });
      onTaskCreated(task.id);
      onRefresh();
    } finally {
      setChecking(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <span>📁</span> {t('inf.sources.title')}
        </h2>
        <p className="text-gray-500 text-sm mt-2 max-w-2xl">{t('inf.sources.subtitle')}</p>
      </div>

      <div className="space-y-3">
        {sources.map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-4 p-4 bg-gray-900/70 border border-gray-800 rounded-2xl hover:border-gray-700 transition"
          >
            <div className="w-12 h-12 rounded-full bg-orange-600 flex items-center justify-center text-white font-bold text-lg shrink-0 shadow-lg shadow-orange-900/30">
              {s.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-grow min-w-0 text-right">
              <p className="text-white font-semibold">{s.name}</p>
              <p className="text-gray-500 text-xs truncate mt-0.5">{s.url}</p>
              <div className="flex flex-wrap gap-1.5 mt-2 justify-end">
                {s.tags.map((tag) => (
                  <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => checkSource(s)}
                disabled={!selectedInfluencerId || checking === s.id}
                className="px-5 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-sm font-bold transition flex items-center gap-2 shadow-lg shadow-orange-900/30"
              >
                {checking === s.id ? <Spinner className="w-4 h-4" /> : null}
                {t('inf.sources.checkNow')}
              </button>
              <button
                onClick={() => { removeSource(s.id); onRefresh(); }}
                className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-gray-800 transition"
                aria-label="delete"
              >
                🗑
              </button>
            </div>
          </div>
        ))}
      </div>

      {!selectedInfluencerId && (
        <p className="text-amber-400/80 text-sm bg-amber-900/10 border border-amber-900/30 rounded-xl px-4 py-3">
          {t('inf.sources.pickPersona')}
        </p>
      )}

      <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-4 space-y-3">
        <p className="text-gray-400 text-sm font-medium">{t('inf.sources.add')}</p>
        <input
          className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:border-orange-500 focus:outline-none"
          placeholder={t('inf.sources.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:border-orange-500 focus:outline-none"
          placeholder="URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          onClick={() => {
            if (name && url) {
              addSource(name, url, ['Instagram', 'تجارة']);
              setName(''); setUrl(''); onRefresh();
            }
          }}
          className="w-full py-2.5 rounded-full border border-orange-700 text-orange-400 hover:bg-orange-900/20 text-sm font-medium transition"
        >
          + {t('inf.sources.add')}
        </button>
      </div>
    </div>
  );
};

export default InfSourcesView;
