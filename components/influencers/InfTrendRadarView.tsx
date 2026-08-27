import React from 'react';
import { useI18n } from '../../i18n';
import type { TrendItem } from '../../services/influencers/types';

interface InfTrendRadarViewProps {
  trends: TrendItem[];
  onRewrite: (topic: string) => void;
  canRewrite: boolean;
  onRefresh: () => void;
}

const formatCount = (n?: number): string => {
  if (!n) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
};

const InfTrendRadarView: React.FC<InfTrendRadarViewProps> = ({
  trends, onRewrite, canRewrite, onRefresh,
}) => {
  const { t } = useI18n();

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-white">{t('inf.trends.title')}</h2>
          <p className="text-gray-500 text-sm mt-2">{t('inf.trends.subtitle')}</p>
        </div>
        <button
          onClick={onRefresh}
          className="px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition"
        >
          {t('inf.trends.refresh')}
        </button>
      </div>

      <div className="bg-gray-900/50 border border-gray-800 rounded-2xl overflow-hidden divide-y divide-gray-800">
        {trends.map((tr) => (
          <div
            key={tr.id}
            className="flex items-center gap-4 p-4 hover:bg-gray-900/80 transition group"
          >
            {/* Thumbnail placeholder */}
            <div className="w-28 h-20 md:w-36 md:h-24 rounded-xl bg-gray-950 border border-gray-800 shrink-0 flex items-center justify-center">
              <span className="text-gray-700 text-2xl">▶</span>
            </div>
            <div className="flex-grow min-w-0 text-right">
              <p className="text-white font-medium text-sm leading-snug group-hover:text-orange-100 transition">
                {tr.topic}
              </p>
              <p className="text-gray-500 text-xs mt-1.5">
                {tr.handle ?? `@${tr.source}`} · {formatCount(tr.views)} {t('inf.trends.views')} · {formatCount(tr.likes)} {t('inf.trends.likes')}
              </p>
            </div>
            <button
              onClick={() => onRewrite(tr.topic)}
              disabled={!canRewrite}
              className="shrink-0 px-4 py-2 rounded-full border border-orange-700/60 text-orange-400 text-xs hover:bg-orange-900/20 disabled:opacity-40 transition whitespace-nowrap"
            >
              {t('inf.trends.rewrite')}
            </button>
          </div>
        ))}
        {trends.length === 0 && (
          <p className="p-8 text-center text-gray-500 text-sm">{t('inf.trends.empty')}</p>
        )}
      </div>
    </div>
  );
};

export default InfTrendRadarView;
