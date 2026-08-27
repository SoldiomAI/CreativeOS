import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { SocialAccount, TaskType } from '../../services/influencers/types';
import {
  updateAccount, accountReadyForProduction, deleteAccount,
} from '../../services/influencers/accounts';
import { tryConnectAccount } from '../../services/influencers/accountConnect';
import { getActivePlaybookForAccount } from '../../services/influencers/playbooks';
import { startProductionLine } from '../../services/production/productionPipeline';
import { canLivePublish } from '../../services/influencers/accounts';
import InfConnectModal from './InfConnectModal';
import Spinner from '../Spinner';

interface InfAccountCardProps {
  account: SocialAccount;
  onRefresh: () => void;
  onTaskCreated: (taskId: string, jobId: string) => void;
}

const InfAccountCard: React.FC<InfAccountCardProps> = ({ account, onRefresh, onTaskCreated }) => {
  const { t } = useI18n();
  const [goal, setGoal] = useState(account.goal);
  const [referenceUrl, setReferenceUrl] = useState(account.referenceUrl);
  const [taskType, setTaskType] = useState<TaskType>(
    account.destination === 'youtube' ? 'short' : 'carousel'
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConnect, setShowConnect] = useState(false);

  const ready = accountReadyForProduction({ ...account, goal, referenceUrl });
  const playbook = getActivePlaybookForAccount(account.id);

  const saveFields = () => {
    updateAccount(account.id, { goal: goal.trim(), referenceUrl: referenceUrl.trim() });
    onRefresh();
  };

  const runProduction = async () => {
    saveFields();
    if (!goal.trim() || !referenceUrl.trim()) {
      setError(t('prod.needGoalRef'));
      return;
    }
    setRunning(true);
    setError(null);
    try {
      const { taskId, error: err, job } = await startProductionLine({
        influencerId: account.influencerId,
        accountId: account.id,
        type: taskType,
      });
      if (err) setError(err);
      else if (taskId) onTaskCreated(taskId, job.id);
      onRefresh();
    } finally {
      setRunning(false);
    }
  };

  const statusColor = {
    connected: 'text-emerald-400',
    'export-only': 'text-amber-400',
    disconnected: 'text-gray-500',
  }[account.connectionStatus];

  return (
    <div className="p-4 rounded-xl border border-gray-800 bg-gray-950/40 space-y-3">
      <div className="flex justify-between items-start gap-2">
        <div>
          <p className="text-white font-semibold">@{account.handle}</p>
          <p className="text-gray-500 text-xs">{account.destination}</p>
        </div>
        <div className="flex gap-2 items-center">
          <span className={`text-[10px] ${statusColor}`}>
            {account.connectionStatus === 'export-only' ? t('acct.exportOnly') : t(`acct.${account.connectionStatus}` as 'acct.connected')}
          </span>
          <button onClick={() => { deleteAccount(account.id); onRefresh(); }} className="text-red-400 text-xs">✕</button>
        </div>
      </div>

      <div>
        <label className="text-gray-500 text-[10px]">{t('prod.goal')}</label>
        <input
          className="w-full mt-1 bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-white text-xs"
          placeholder={t('prod.goalPlaceholder')}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          onBlur={saveFields}
        />
      </div>

      <div>
        <label className="text-gray-500 text-[10px]">{t('prod.referenceUrl')}</label>
        <input
          className="w-full mt-1 bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-white text-xs"
          placeholder="https://instagram.com/... or youtube.com/@..."
          value={referenceUrl}
          dir="ltr"
          onChange={(e) => setReferenceUrl(e.target.value)}
          onBlur={saveFields}
        />
      </div>

      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setShowConnect(true)}
          className="px-3 py-1.5 rounded-full border border-orange-700 text-orange-400 text-xs hover:bg-orange-900/20"
        >
          {t('acct.linkAccount')}
        </button>
        {playbook && (
          <span className="text-emerald-500/80 text-[10px] self-center">{t('playbook.activeOnAccount')}</span>
        )}
      </div>

      <div className="flex gap-2">
        {(['carousel', 'short'] as const).map((tp) => (
          <button
            key={tp}
            type="button"
            onClick={() => setTaskType(tp)}
            className={`flex-1 py-1.5 rounded-full text-xs border ${
              taskType === tp ? 'border-orange-600 text-orange-300 bg-orange-900/20' : 'border-gray-700 text-gray-500'
            }`}
          >
            {tp === 'carousel' ? 'Carousel' : 'Short/YT'}
          </button>
        ))}
      </div>

      {error && <p className="text-red-400 text-xs">{error}</p>}

      <button
        type="button"
        onClick={runProduction}
        disabled={!ready || running}
        className="w-full py-2.5 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-2"
      >
        {running && <Spinner className="w-4 h-4" />}
        {running ? t('pipeline.running') : t('playbook.runAccount')}
      </button>

      {!ready && (
        <p className="text-amber-500/80 text-[10px] text-center">{t('prod.needGoalRef')}</p>
      )}

      {!canLivePublish(account) && ready && (
        <p className="text-gray-600 text-[10px] text-center">{t('prod.exportOnlyHint')}</p>
      )}

      {showConnect && (
        <InfConnectModal
          account={account}
          onClose={() => setShowConnect(false)}
          onConnected={(status) => {
            updateAccount(account.id, { connectionStatus: status });
            onRefresh();
            setShowConnect(false);
          }}
        />
      )}
    </div>
  );
};

export default InfAccountCard;
