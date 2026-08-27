import React from 'react';
import { useI18n } from '../../i18n';
import type { ReviewColumn } from '../../services/influencers/types';
import InfTenantSwitcher from './InfTenantSwitcher';

export type InfView =
  | 'board'
  | 'sources'
  | 'radar'
  | 'dialect'
  | 'numbers'
  | 'personas'
  | 'assign';

interface InfTopBarProps {
  view: InfView;
  reviewCol: ReviewColumn;
  counts: { all: number; review: number; scheduled: number; published: number };
  copilotOk: boolean;
  onView: (v: InfView) => void;
  onReviewCol: (c: ReviewColumn) => void;
  onTenantSwitch: () => void;
}

const InfTopBar: React.FC<InfTopBarProps> = ({
  view, reviewCol, counts, copilotOk, onView, onReviewCol, onTenantSwitch,
}) => {
  const { t } = useI18n();

  const pill = (active: boolean, orange = false) =>
    `px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
      active
        ? orange
          ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/40'
          : 'bg-amber-900/50 text-amber-200 border border-amber-800/60'
        : 'bg-gray-800/80 text-gray-400 hover:text-white hover:bg-gray-800 border border-transparent'
    }`;

  return (
    <header className="shrink-0 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-900/30">
            <span className="text-white font-black text-lg">C</span>
          </div>
          <div>
            <p className="text-white font-bold tracking-tight">CreativeOS</p>
            <p className="text-gray-500 text-xs">{t('inf.subtitle')}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <InfTenantSwitcher onSwitch={onTenantSwitch} />
          <span className={`px-3 py-1 rounded-full text-xs font-mono border ${
            copilotOk
              ? 'bg-orange-900/30 text-orange-300 border-orange-800/60'
              : 'bg-red-900/30 text-red-300 border-red-800/60'
          }`}>
            Copilot CLI {copilotOk ? '✓' : '—'}
          </span>
          <button
            onClick={() => onView('assign')}
            className="px-5 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm shadow-lg shadow-orange-900/40 transition"
          >
            {t('inf.addNews')}
          </button>
        </div>
      </div>

      <nav className="flex gap-2 overflow-x-auto pb-1">
        {([
          ['all', t('inf.review.all'), counts.all],
          ['review', t('inf.review.pending'), counts.review],
          ['scheduled', t('inf.review.scheduled'), counts.scheduled],
          ['published', t('inf.review.published'), counts.published],
        ] as const).map(([col, label, n]) => (
          <button
            key={col}
            onClick={() => { onReviewCol(col); onView('board'); }}
            className={pill(view === 'board' && reviewCol === col, view === 'board' && reviewCol === col)}
          >
            {label} {n}
          </button>
        ))}

        <span className="w-px h-8 bg-gray-700 mx-1 shrink-0 self-center" />

        {([
          ['personas', t('inf.nav.registry')],
          ['sources', t('inf.nav.sources')],
          ['dialect', t('inf.nav.dialect')],
          ['radar', t('inf.nav.radar')],
          ['numbers', t('inf.nav.analytics')],
        ] as const).map(([v, label]) => (
          <button key={v} onClick={() => onView(v)} className={pill(view === v, view === v)}>
            {label}
          </button>
        ))}
      </nav>
    </header>
  );
};

export default InfTopBar;
