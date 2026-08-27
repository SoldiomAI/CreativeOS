import React from 'react';
import { useI18n } from '../../i18n';
import type { GapProposal } from '../../services/influencers/types';
import { acceptGapProposal } from '../../services/production/gapAnalysis';
import { updateTask } from '../../services/influencers/tasks';

interface InfGapProposalCardProps {
  proposals: GapProposal[];
  taskId?: string;
  onRefresh?: () => void;
}

const InfGapProposalCard: React.FC<InfGapProposalCardProps> = ({ proposals, taskId, onRefresh }) => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

  if (!proposals.length) return null;

  const handleAccept = (p: GapProposal) => {
    const accepted = acceptGapProposal(p);
    if (taskId) {
      const updated = proposals.map((x) => (x.id === p.id ? accepted : x));
      updateTask(taskId, { gapProposals: updated });
    }
    onRefresh?.();
  };

  return (
    <div className="bg-gray-900/70 border border-amber-900/40 rounded-2xl p-5 space-y-3">
      <div>
        <h3 className="text-amber-400 font-bold text-sm">{t('gap.title')}</h3>
        <p className="text-gray-500 text-xs mt-1">{t('gap.subtitle')}</p>
      </div>
      {proposals.filter((p) => p.status !== 'dismissed').map((p) => (
        <div key={p.id} className="bg-gray-950/80 border border-gray-800 rounded-xl p-4 text-sm">
          <p className="text-white font-medium">
            {isAr
              ? `ناقص ${p.missingCapability} — أنصح ${p.recommendation.toUpperCase()} لأن ${p.reason}`
              : `Missing: ${p.missingCapability} — recommend ${p.recommendation.toUpperCase()}: ${p.reason}`}
          </p>
          <p className="text-gray-500 text-xs mt-2">{p.plugInHint}</p>
          {p.alsoAvailableAs && (
            <p className="text-gray-600 text-[10px] mt-1">
              {t('gap.also')}: {p.alsoAvailableAs.toUpperCase()}
            </p>
          )}
          {p.status === 'proposed' && (
            <button
              onClick={() => handleAccept(p)}
              className="mt-3 px-4 py-1.5 rounded-full border border-orange-700 text-orange-400 text-xs hover:bg-orange-900/20"
            >
              {t('gap.addToSystem')}
            </button>
          )}
          {p.status === 'accepted' && (
            <span className="inline-block mt-2 text-emerald-500 text-xs">{t('gap.saved')}</span>
          )}
        </div>
      ))}
    </div>
  );
};

export default InfGapProposalCard;
