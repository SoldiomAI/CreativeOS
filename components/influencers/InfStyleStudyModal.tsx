import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { GrowthPlaybook } from '../../services/influencers/types';
import { listAccounts } from '../../services/influencers/accounts';
import { applyPlaybook } from '../../services/influencers/playbooks';
import { imitatePublicAccount } from '../../services/production/styleStudy';
import InfPlaybookPanel from './InfPlaybookPanel';
import Spinner from '../Spinner';

interface InfStyleStudyModalProps {
  influencerId: string;
  onClose: () => void;
  onApplied: (playbook: GrowthPlaybook) => void;
}

const InfStyleStudyModal: React.FC<InfStyleStudyModalProps> = ({
  influencerId, onClose, onApplied,
}) => {
  const { t } = useI18n();
  const accounts = listAccounts(influencerId);
  const [url, setUrl] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playbook, setPlaybook] = useState<GrowthPlaybook | null>(null);

  const runStudy = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    setPlaybook(null);
    const result = await imitatePublicAccount(
      influencerId,
      url.trim(),
      accountId || undefined,
      false
    );
    setLoading(false);
    if (result.playbook) setPlaybook(result.playbook);
    if (result.error && result.playbook?.status !== 'complete') {
      setError(result.error);
    }
  };

  const handleApply = () => {
    if (!playbook || playbook.status !== 'complete') return;
    const applied = applyPlaybook(playbook.id, influencerId, accountId || undefined);
    if (applied) {
      onApplied(applied);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="p-5 border-b border-gray-800 flex justify-between items-start sticky top-0 bg-gray-900 z-10">
          <div>
            <h2 className="text-white font-bold text-lg">{t('playbook.imitate')}</h2>
            <p className="text-gray-500 text-xs mt-1">{t('playbook.imitateSub')}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white">✕</button>
        </div>

        <div className="p-5 space-y-4">
          {accounts.length > 0 && (
            <div>
              <label className="text-gray-400 text-xs block mb-1">{t('playbook.bindAccount')}</label>
              <select
                className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>@{a.handle} · {a.platform}</option>
                ))}
              </select>
            </div>
          )}

          <input
            className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:border-orange-500 focus:outline-none"
            placeholder="https://instagram.com/... or youtube.com/@..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            dir="ltr"
          />

          <button
            onClick={runStudy}
            disabled={loading || !url.trim()}
            className="w-full py-3 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-2"
          >
            {loading && <Spinner className="w-4 h-4" />}
            {loading ? t('playbook.building') : t('playbook.build')}
          </button>

          {error && (
            <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-3 text-red-300 text-xs">
              {error}
            </div>
          )}

          {playbook && playbook.status === 'complete' && (
            <div className="bg-gray-950/80 border border-orange-900/30 rounded-xl p-4">
              <InfPlaybookPanel playbook={playbook} />
              <button
                onClick={handleApply}
                className="w-full mt-4 py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold"
              >
                {t('playbook.apply')}
              </button>
            </div>
          )}

          {playbook && playbook.status !== 'complete' && (
            <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-3 text-red-300 text-xs">
              {playbook.status === 'private' ? t('playbook.private') : (playbook.error ?? t('playbook.unavailable'))}
            </div>
          )}

          <p className="text-gray-600 text-[10px] leading-relaxed">{t('playbook.disclaimer')}</p>
        </div>
      </div>
    </div>
  );
};

export default InfStyleStudyModal;
