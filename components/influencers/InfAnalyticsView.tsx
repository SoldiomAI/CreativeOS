import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import { buildDecisionDashboard, DEMO_LEADERBOARD } from '../../services/production/analytics';
import type { LeaderboardEntry } from '../../services/influencers/types';

type MetricFilter = 'followers' | 'saves' | 'shares';

interface InfAnalyticsViewProps {
  influencerName?: string;
}

const InfAnalyticsView: React.FC<InfAnalyticsViewProps> = ({ influencerName }) => {
  const { t } = useI18n();
  const [filter, setFilter] = useState<MetricFilter>('followers');
  const decisions = buildDecisionDashboard();

  const filtered: LeaderboardEntry[] = DEMO_LEADERBOARD
    .filter((e) => e.metricType === filter)
    .sort((a, b) => b.metric - a.metric);

  const filterPill = (active: boolean) =>
    `px-4 py-2 rounded-full text-sm font-medium transition flex items-center gap-1.5 ${
      active
        ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/30'
        : 'bg-gray-800 text-gray-400 hover:text-white border border-gray-700'
    }`;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Decision dashboard */}
      <section>
        <h2 className="text-xl font-bold text-white">{t('inf.decisions.title')}</h2>
        <p className="text-gray-500 text-sm mt-1">{t('inf.decisions.subtitle')}</p>
        <div className="grid md:grid-cols-3 gap-4 mt-4">
          {decisions.map((dc) => (
            <div
              key={dc.id}
              className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition"
            >
              <h3 className="text-white font-semibold text-sm">{dc.title}</h3>
              <p className="text-gray-400 text-xs mt-2 leading-relaxed">{dc.insight}</p>
              <button className="text-emerald-400 text-xs mt-3 hover:text-emerald-300 text-right w-full">
                → {dc.action}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* مين جاب شنو leaderboard */}
      <section className="bg-gray-900/50 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            {t('inf.analytics.title')} 🏆
          </h2>
          <div className="flex gap-2 flex-wrap">
            {([
              ['followers', t('inf.leader.followers'), '👥'],
              ['saves', t('inf.leader.saves'), '📌'],
              ['shares', t('inf.leader.shares'), '📤'],
            ] as const).map(([id, label, emoji]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={filterPill(filter === id)}
              >
                {emoji} {label}
              </button>
            ))}
          </div>
        </div>

        {influencerName && (
          <p className="text-gray-500 text-xs mb-4">{influencerName}</p>
        )}

        <div className="space-y-2">
          {filtered.map((entry, i) => (
            <div
              key={entry.id}
              className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-900/80 transition"
            >
              <span className="w-8 h-8 rounded-full bg-orange-900/40 text-orange-400 flex items-center justify-center font-bold text-sm shrink-0">
                {i + 1}
              </span>
              <p className="flex-grow text-white text-sm text-right min-w-0">{entry.title}</p>
              <span className="text-orange-400 text-sm font-mono shrink-0 whitespace-nowrap">
                {entry.metric.toLocaleString('ar-KW')} · {entry.format}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default InfAnalyticsView;
