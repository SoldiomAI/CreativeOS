import React, { useState, useEffect } from 'react';
import { useI18n } from '../../i18n';
import type { InfluencerPersona } from '../../services/influencers/types';
import { listAccounts } from '../../services/influencers/accounts';
import { resolvePlaybookForGeneration } from '../../services/influencers/playbooks';
import { runAutomationPipeline } from '../../services/production/automationPipeline';
import { getRunAccountBrief } from '../../services/production/styleStudy';
import { getPipelineJob } from '../../services/influencers/pipeline';
import Spinner from '../Spinner';

interface InfAssignTaskPanelProps {
  influencers: InfluencerPersona[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  initialBrief?: string;
  onClose: () => void;
  onTaskCreated: (taskId: string) => void;
  onRefresh: () => void;
  onPipelineUpdate?: (jobId: string) => void;
}

const InfAssignTaskPanel: React.FC<InfAssignTaskPanelProps> = ({
  influencers, selectedId, onSelect, initialBrief = '', onClose, onTaskCreated, onRefresh, onPipelineUpdate,
}) => {
  const { t } = useI18n();
  const [brief, setBrief] = useState(initialBrief);
  const [taskType, setTaskType] = useState<'carousel' | 'youtube'>('carousel');
  const [isShort, setIsShort] = useState(true);
  const [accountId, setAccountId] = useState('');
  const [studyUrl, setStudyUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stageLog, setStageLog] = useState<string[]>([]);

  const selected = influencers.find((i) => i.id === selectedId);
  const accounts = selectedId ? listAccounts(selectedId) : [];
  const effectiveAccountId = accountId || accounts[0]?.id || '';
  const activePlaybook = selectedId && effectiveAccountId
    ? resolvePlaybookForGeneration(selectedId, effectiveAccountId)
    : undefined;

  useEffect(() => {
    if (initialBrief) setBrief(initialBrief);
  }, [initialBrief]);

  const fillFromPlaybook = () => {
    if (!activePlaybook) return;
    setBrief(getRunAccountBrief(activePlaybook));
  };

  const run = async () => {
    if (!selected || !brief.trim() || !effectiveAccountId) {
      setError(t('accounts.pickAccount'));
      return;
    }
    setGenerating(true);
    setError(null);
    setStageLog([t('pipeline.start')]);

    try {
      const { taskId, error: pipeErr, job } = await runAutomationPipeline({
        influencerId: selected.id,
        accountId: effectiveAccountId,
        type: taskType === 'carousel' ? 'carousel' : (isShort ? 'short' : 'youtube'),
        brief: brief.trim(),
        studyUrl: studyUrl.trim() || undefined,
      });

      const updatedJob = getPipelineJob(job.id);
      setStageLog(updatedJob?.logs ?? []);

      if (pipeErr) {
        setError(pipeErr);
      } else if (taskId) {
        onTaskCreated(taskId);
        onPipelineUpdate?.(job.id);
        onRefresh();
        onClose();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b border-gray-800 flex justify-between items-center sticky top-0 bg-gray-900 z-10">
          <h2 className="text-white font-bold">{t('inf.addNews')}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-gray-400 text-xs block mb-1">{t('inf.task.influencer')}</label>
            <select className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm"
              value={selectedId ?? ''} onChange={(e) => onSelect(e.target.value)}>
              <option value="">—</option>
              {influencers.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>

          {accounts.length > 0 && (
            <div>
              <label className="text-gray-400 text-xs block mb-1">{t('accounts.pick')}</label>
              <select className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm"
                value={effectiveAccountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>@{a.handle} · {a.platform}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex gap-2">
            {(['carousel', 'youtube'] as const).map((tp) => (
              <button key={tp} onClick={() => setTaskType(tp)}
                className={`flex-1 py-2 rounded-full text-sm border transition ${
                  taskType === tp ? 'border-orange-600 bg-orange-900/30 text-orange-300' : 'border-gray-700 text-gray-500'
                }`}>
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

          <textarea className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm h-28 text-right"
            placeholder={t('inf.task.briefPlaceholder')} value={brief} onChange={(e) => setBrief(e.target.value)} />

          {activePlaybook && (
            <button
              type="button"
              onClick={fillFromPlaybook}
              className="w-full py-2 rounded-full border border-orange-700 text-orange-400 text-sm hover:bg-orange-900/20"
            >
              {t('playbook.runAccount')}
            </button>
          )}

          <div>
            <label className="text-gray-400 text-xs block mb-1">{t('study.optionalUrl')}</label>
            <input className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm" dir="ltr"
              placeholder="https://instagram.com/... (public only)" value={studyUrl} onChange={(e) => setStudyUrl(e.target.value)} />
          </div>

          {stageLog.length > 0 && generating && (
            <div className="bg-gray-950 rounded-xl p-3 text-xs text-gray-500 space-y-1 max-h-24 overflow-y-auto">
              {stageLog.map((l, i) => <p key={i}>{l}</p>)}
            </div>
          )}

          {error && <p className="text-red-400 text-xs">{error}</p>}

          <button onClick={run} disabled={!selected || !brief.trim() || generating || !effectiveAccountId}
            className="w-full py-3 rounded-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-2">
            {generating && <Spinner className="w-4 h-4" />}
            {generating ? t('pipeline.running') : t('pipeline.run')}
          </button>
          <p className="text-gray-600 text-xs text-center">{t('pipeline.hint')}</p>
        </div>
      </div>
    </div>
  );
};

export default InfAssignTaskPanel;
