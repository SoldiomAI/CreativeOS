import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { NewsSource } from '../../services/influencers/types';
import { addSource, removeSource, fetchSourceNow } from '../../services/production/newsSources';
import Spinner from '../Spinner';

interface InfSourcesViewProps {
  sources: NewsSource[];
  onRefresh: () => void;
  onGoProduction: () => void;
}

const InfSourcesView: React.FC<InfSourcesViewProps> = ({
  sources, onRefresh, onGoProduction,
}) => {
  const { t } = useI18n();
  const [checking, setChecking] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  const checkSource = async (source: NewsSource) => {
    setChecking(source.id);
    try {
      const updated = await fetchSourceNow(source);
      onRefresh();
      sessionStorage.setItem('creativeos.prodHint', updated.lastHeadline ?? source.name);
      onGoProduction();
    } finally {
      setChecking(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2"><span>📁</span> {t('inf.sources.title')}</h2>
        <p className="text-gray-500 text-sm mt-2 max-w-2xl">{t('prod.sourcesHint')}</p>
      </div>

      <div className="space-y-3">
        {sources.map((s) => (
          <div key={s.id} className="flex items-center gap-4 p-4 bg-gray-900/70 border border-gray-800 rounded-2xl">
            <div className="flex-grow min-w-0 text-right">
              <p className="text-white font-semibold">{s.name}</p>
              <p className="text-gray-500 text-xs truncate">{s.url}</p>
            </div>
            <button onClick={() => checkSource(s)} disabled={checking === s.id}
              className="px-5 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-sm font-bold flex items-center gap-2">
              {checking === s.id && <Spinner className="w-4 h-4" />}
              {t('prod.sendToLine')}
            </button>
            <button onClick={() => { removeSource(s.id); onRefresh(); }} className="p-2 text-gray-500 hover:text-red-400">🗑</button>
          </div>
        ))}
      </div>

      <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-4 space-y-3">
        <input className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm" placeholder={t('inf.sources.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm" placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" />
        <button onClick={() => { if (name && url) { addSource(name, url, ['Instagram', 'تجارة']); setName(''); setUrl(''); onRefresh(); } }}
          className="w-full py-2.5 rounded-full border border-orange-700 text-orange-400 text-sm">+ {t('inf.sources.add')}</button>
      </div>
    </div>
  );
};

export default InfSourcesView;
