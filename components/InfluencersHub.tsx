import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { listInfluencers, getInfluencer } from '../services/influencers/registry';
import { listTasks, getTask, tasksByReviewColumn } from '../services/influencers/tasks';
import { listAccounts, getAccount, canLivePublish } from '../services/influencers/accounts';
import { getPipelineJob } from '../services/influencers/pipeline';
import type { ReviewColumn, ProductionTask, PipelineJob, InfluencerPersona } from '../services/influencers/types';
import { listSources, refreshTrendRadar, listTrends } from '../services/production/newsSources';
import { checkCopilotHealth, type CopilotHealth } from '../services/production/copilotClient';
import { getDialectTable, saveDialectTable, applyDialect, type DialectEntry } from '../services/production/bannedWords';

import InfTopBar, { type InfView } from './influencers/InfTopBar';
import InfReviewBoard from './influencers/InfReviewBoard';
import InfSourcesView from './influencers/InfSourcesView';
import InfTrendRadarView from './influencers/InfTrendRadarView';
import InfAnalyticsView from './influencers/InfAnalyticsView';
import InfPersonasPanel from './influencers/InfPersonasPanel';
import InfPipelineBar from './influencers/InfPipelineBar';

const InfluencersHub: React.FC = () => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

  const [view, setView] = useState<InfView>('production');
  const [reviewCol, setReviewCol] = useState<ReviewColumn>('all');
  const [influencers, setInfluencers] = useState<InfluencerPersona[]>([]);
  const [tasks, setTasks] = useState<ProductionTask[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [copilotHealth, setCopilotHealth] = useState<CopilotHealth | null>(null);
  const [sources, setSources] = useState(listSources());
  const [trends, setTrends] = useState(listTrends());
  const [dialectTable, setDialectTable] = useState<DialectEntry[]>(getDialectTable());
  const [activeJob, setActiveJob] = useState<PipelineJob | null>(null);

  const refresh = useCallback(() => {
    const infs = listInfluencers();
    setInfluencers(infs);
    setTasks(listTasks());
    setSources(listSources());
    setTrends(listTrends());
    setDialectTable(getDialectTable());
    if (!selectedId && infs[0]) setSelectedId(infs[0].id);
  }, [selectedId]);

  useEffect(() => {
    refresh();
    checkCopilotHealth().then(setCopilotHealth);
    const onInf = () => refresh();
    const onTenant = () => {
      setSelectedId(null);
      setSelectedTaskId(null);
      refresh();
    };
    window.addEventListener('creativeos:influencers-changed', onInf);
    window.addEventListener('creativeos:tenant-changed', onTenant);
    return () => {
      window.removeEventListener('creativeos:influencers-changed', onInf);
      window.removeEventListener('creativeos:tenant-changed', onTenant);
    };
  }, [refresh]);

  const counts = useMemo(() => ({
    all: tasksByReviewColumn('all').length,
    review: tasksByReviewColumn('review').length,
    scheduled: tasksByReviewColumn('scheduled').length,
    published: tasksByReviewColumn('published').length,
  }), [tasks]);

  const filteredTasks = useMemo(() => tasksByReviewColumn(reviewCol), [tasks, reviewCol]);

  const activeTask = useMemo(() => {
    if (selectedTaskId) return getTask(selectedTaskId) ?? filteredTasks[0] ?? null;
    return filteredTasks[0] ?? null;
  }, [selectedTaskId, filteredTasks, tasks]);

  const activeAccount = activeTask?.accountId ? getAccount(activeTask.accountId) : undefined;
  const livePublishOk = canLivePublish(activeAccount);

  useEffect(() => {
    if (activeTask && !selectedTaskId) setSelectedTaskId(activeTask.id);
  }, [activeTask, selectedTaskId]);

  const selected = selectedId ? getInfluencer(selectedId) : null;

  const handleTaskCreated = (taskId: string, jobId: string) => {
    setSelectedTaskId(taskId);
    setActiveJob(getPipelineJob(jobId) ?? null);
    setView('board');
    setReviewCol('review');
    refresh();
  };

  const handleGoProduction = () => setView('production');

  const handleTrendRewrite = (topic: string) => {
    sessionStorage.setItem('creativeos.prodHint', topic);
    setView('production');
  };

  const inputCls = 'w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none text-right';

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden bg-[#0a0a0b]" dir={isAr ? 'rtl' : 'ltr'}>
      <InfTopBar
        view={view}
        reviewCol={reviewCol}
        counts={counts}
        copilotOk={!!copilotHealth?.copilotInstalled}
        onView={setView}
        onReviewCol={(c) => { setReviewCol(c); setSelectedTaskId(null); }}
        onTenantSwitch={refresh}
      />

      <InfPipelineBar job={activeJob} />

      {view !== 'production' && (
        <div className="flex items-center gap-2 overflow-x-auto shrink-0 pb-1">
          <span className="text-gray-600 text-xs shrink-0">{t('inf.task.influencer')}:</span>
          {influencers.map((inf) => (
            <button key={inf.id} onClick={() => setSelectedId(inf.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs whitespace-nowrap border transition ${
                selectedId === inf.id ? 'border-orange-600 bg-orange-900/20 text-orange-300' : 'border-gray-800 text-gray-500'
              }`}>
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: inf.avatarColor }}>
                {inf.name.charAt(0)}
              </span>
              {inf.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex-grow min-h-0 overflow-y-auto pb-4">
        {view === 'production' && (
          <InfPersonasPanel
            influencers={influencers}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onRefresh={refresh}
            onTaskCreated={handleTaskCreated}
          />
        )}

        {view === 'board' && (
          activeTask ? (
            <InfReviewBoard task={activeTask} canLivePublish={livePublishOk} onRefresh={refresh} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <p className="text-gray-500">{t('inf.review.empty')}</p>
              <button onClick={handleGoProduction} className="mt-4 px-6 py-2.5 rounded-full bg-orange-600 text-white font-bold text-sm">
                {t('prod.title')}
              </button>
            </div>
          )
        )}

        {view === 'sources' && (
          <InfSourcesView sources={sources} onRefresh={refresh} onGoProduction={handleGoProduction} />
        )}

        {view === 'radar' && (
          <InfTrendRadarView trends={trends} canRewrite={!!selected} onRewrite={handleTrendRewrite}
            onRefresh={async () => { await refreshTrendRadar(); refresh(); }} />
        )}

        {view === 'numbers' && <InfAnalyticsView influencerName={selected?.name} />}

        {view === 'dialect' && (
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5 animate-fade-in">
            <h2 className="text-xl font-bold text-white">{t('inf.dialect.title')}</h2>
            <p className="text-gray-500 text-sm mt-2 mb-4">{t('inf.dialect.hint')}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 text-xs border-b border-gray-800">
                    <th className="py-2 text-right">{t('inf.dialect.banned')}</th>
                    <th className="py-2 text-right">{t('inf.dialect.replace')}</th>
                    <th className="py-2 text-right">{t('inf.dialect.note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {dialectTable.map((row, i) => (
                    <tr key={i} className="border-b border-gray-900">
                      <td className="py-2 pr-2"><input className={inputCls} value={row.banned}
                        onChange={(e) => { const n = [...dialectTable]; n[i] = { ...row, banned: e.target.value }; setDialectTable(n); }} /></td>
                      <td className="py-2 pr-2"><input className={inputCls} value={row.replacement}
                        onChange={(e) => { const n = [...dialectTable]; n[i] = { ...row, replacement: e.target.value }; setDialectTable(n); }} /></td>
                      <td className="py-2 text-gray-600 text-xs">{row.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button onClick={() => { saveDialectTable(dialectTable); refresh(); }}
              className="mt-4 px-6 py-2.5 rounded-full bg-orange-600 text-white text-sm font-bold">{t('inf.dialect.save')}</button>
            <p className="text-gray-600 text-xs mt-3">{t('inf.dialect.preview')}: {applyDialect('كيف حالك؟ هذا جيد جداً')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InfluencersHub;
