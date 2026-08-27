import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import Spinner from './Spinner';
import { listInfluencers, getInfluencer, createInfluencer } from '../services/influencers/registry';
import {
  listTasks, createTask, updateTask, updateTaskStatus, getTask,
  tasksByReviewColumn, updateCarouselSlides,
} from '../services/influencers/tasks';
import type {
  InfluencerPersona, InfluencerPlatform, ProductionTask,
  ReviewColumn, CarouselSlide, CarouselResult,
} from '../services/influencers/types';
import { listSources, addSource, removeSource, fetchAllSources, refreshTrendRadar, listTrends } from '../services/production/newsSources';
import { generateCarousel, generateYouTube, rewriteTrendInStyle } from '../services/production/carouselFactory';
import { checkCopilotHealth, type CopilotHealth } from '../services/production/copilotClient';
import { getDialectTable, saveDialectTable, applyDialect, type DialectEntry } from '../services/production/bannedWords';
import { renderSlidePreview, exportCarouselZip, downloadCaption } from '../services/production/exportSlides';
import { scheduleToBlotato, BLOTATO_PLATFORMS, type BlotatoPlatform } from '../services/production/blotato';
import { getDemoMetrics, buildDecisionCards, loadIntegrations, toggleIntegration } from '../services/production/analytics';

type View = 'registry' | 'task' | 'review' | 'editor' | 'sources' | 'dialect' | 'analytics';

const PLATFORM_LABELS: Record<InfluencerPlatform, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  threads: 'Threads',
  x: 'X',
};

const InfluencersHub: React.FC = () => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

  const [view, setView] = useState<View>('registry');
  const [influencers, setInfluencers] = useState<InfluencerPersona[]>([]);
  const [tasks, setTasks] = useState<ProductionTask[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [reviewCol, setReviewCol] = useState<ReviewColumn>('all');
  const [copilotHealth, setCopilotHealth] = useState<CopilotHealth | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState('');
  const [taskType, setTaskType] = useState<'carousel' | 'youtube'>('carousel');
  const [isShort, setIsShort] = useState(true);
  const [editingSlideIdx, setEditingSlideIdx] = useState(0);
  const [dialectTable, setDialectTable] = useState<DialectEntry[]>(getDialectTable());
  const [sources, setSources] = useState(listSources());
  const [trends, setTrends] = useState(listTrends());
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [schedulePlatforms, setSchedulePlatforms] = useState<BlotatoPlatform[]>(['instagram']);
  const [scheduleAt, setScheduleAt] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newPersona, setNewPersona] = useState({ name: '', bio: '', visualVibe: '', platforms: ['instagram'] as InfluencerPlatform[] });

  const refresh = useCallback(() => {
    setInfluencers(listInfluencers());
    setTasks(listTasks());
    setSources(listSources());
    setTrends(listTrends());
    setDialectTable(getDialectTable());
  }, []);

  useEffect(() => {
    refresh();
    checkCopilotHealth().then(setCopilotHealth);
    const handler = () => refresh();
    window.addEventListener('creativeos:influencers-changed', handler);
    return () => window.removeEventListener('creativeos:influencers-changed', handler);
  }, [refresh]);

  const selected = selectedId ? getInfluencer(selectedId) : null;
  const selectedTask = selectedTaskId ? getTask(selectedTaskId) : null;
  const carouselResult = selectedTask?.result && 'slides' in selectedTask.result
    ? (selectedTask.result as CarouselResult)
    : null;

  const reviewTasks = useMemo(() => tasksByReviewColumn(reviewCol), [tasks, reviewCol]);

  const assignTask = async () => {
    if (!selected || !brief.trim()) return;
    setGenerating(true);
    setError(null);
    const task = createTask(selected.id, taskType === 'carousel' ? 'carousel' : 'youtube', brief.trim());
    updateTaskStatus(task.id, 'generating');

    try {
      if (taskType === 'carousel') {
        const { result, source, error: genErr } = await generateCarousel(selected, brief.trim());
        updateTask(task.id, { result, status: 'review', generatedBy: source, error: genErr });
        setSelectedTaskId(task.id);
        setView('editor');
        if (genErr) setError(genErr);
      } else {
        const { result, source, error: genErr } = await generateYouTube(selected, brief.trim(), isShort);
        updateTask(task.id, { result, status: 'review', generatedBy: source, error: genErr });
        setSelectedTaskId(task.id);
        if (genErr) setError(genErr);
      }
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.error'));
      updateTaskStatus(task.id, 'failed');
    } finally {
      setGenerating(false);
    }
  };

  const updateSlideField = (field: keyof CarouselSlide, value: string) => {
    if (!selectedTaskId || !carouselResult) return;
    const slides = [...carouselResult.slides];
    slides[editingSlideIdx] = { ...slides[editingSlideIdx], [field]: value };
    updateCarouselSlides(selectedTaskId, slides);
    refresh();
  };

  const handleSchedule = () => {
    if (!selectedTaskId || !carouselResult) return;
    scheduleToBlotato(
      selectedTaskId,
      carouselResult.caption,
      schedulePlatforms,
      scheduleAt || new Date(Date.now() + 86400000).toISOString()
    );
    updateTaskStatus(selectedTaskId, 'scheduled');
    refresh();
  };

  const handleTrendRewrite = async (topic: string) => {
    if (!selected) return;
    setGenerating(true);
    const { text } = await rewriteTrendInStyle(selected, topic);
    setBrief(text);
    setGenerating(false);
    setView('task');
  };

  const accentBtn = 'bg-orange-600 hover:bg-orange-500 text-white font-bold px-4 py-2 rounded-lg transition';
  const card = 'bg-gray-800/60 border border-gray-700 rounded-xl p-4 backdrop-blur-sm';
  const input = 'w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:border-orange-500 focus:outline-none';

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <span className="w-2 h-8 bg-orange-500 rounded-full" />
            {t('inf.title')}
          </h2>
          <p className="text-gray-400 text-sm mt-1">{t('inf.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`px-3 py-1 rounded-full text-xs font-mono border ${
            copilotHealth?.copilotInstalled
              ? 'bg-orange-900/30 text-orange-300 border-orange-800'
              : 'bg-red-900/30 text-red-300 border-red-800'
          }`}>
            Copilot CLI: {copilotHealth?.copilotInstalled ? `✓ ${copilotHealth.version ?? 'ready'}` : t('inf.copilotOffline')}
          </span>
        </div>
      </div>

      {/* Sub-nav */}
      <nav className="flex gap-2 overflow-x-auto shrink-0 pb-1">
        {([
          ['registry', t('inf.nav.registry')],
          ['task', t('inf.nav.tasks')],
          ['review', t('inf.nav.review')],
          ['sources', t('inf.nav.sources')],
          ['dialect', t('inf.nav.dialect')],
          ['analytics', t('inf.nav.analytics')],
        ] as const).map(([v, label]) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition ${
              view === v || (view === 'editor' && v === 'review')
                ? 'bg-orange-600/20 text-orange-300 border border-orange-800'
                : 'text-gray-400 hover:text-white hover:bg-gray-800'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="bg-red-900/30 border border-red-800 text-red-200 text-sm rounded-lg px-4 py-2 shrink-0">
          {error}
          {copilotHealth?.installSteps && (
            <ul className="mt-2 list-disc list-inside text-xs text-red-300">
              {copilotHealth.installSteps.map((s) => <li key={s}>{s}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="flex-grow min-h-0 overflow-y-auto">
        {/* REGISTRY */}
        {view === 'registry' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className={card}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-bold">{t('inf.registry.title')}</h3>
                <button onClick={() => setShowCreateForm(!showCreateForm)} className={accentBtn + ' text-sm'}>
                  + {t('inf.registry.create')}
                </button>
              </div>
              {showCreateForm && (
                <div className="space-y-2 mb-4 p-3 bg-gray-900/50 rounded-lg border border-orange-900/30">
                  <input className={input} placeholder={t('inf.registry.name')} value={newPersona.name}
                    onChange={(e) => setNewPersona({ ...newPersona, name: e.target.value })} />
                  <textarea className={input + ' h-16'} placeholder={t('inf.registry.bio')} value={newPersona.bio}
                    onChange={(e) => setNewPersona({ ...newPersona, bio: e.target.value })} />
                  <input className={input} placeholder={t('inf.registry.vibe')} value={newPersona.visualVibe}
                    onChange={(e) => setNewPersona({ ...newPersona, visualVibe: e.target.value })} />
                  <button
                    className={accentBtn + ' w-full text-sm'}
                    onClick={() => {
                      if (!newPersona.name.trim()) return;
                      const p = createInfluencer(newPersona);
                      setSelectedId(p.id);
                      setShowCreateForm(false);
                      setNewPersona({ name: '', bio: '', visualVibe: '', platforms: ['instagram'] });
                      refresh();
                    }}
                  >
                    {t('inf.registry.save')}
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {influencers.map((inf) => (
                  <button
                    key={inf.id}
                    onClick={() => { setSelectedId(inf.id); setView('task'); }}
                    className={`w-full text-left rtl:text-right p-3 rounded-lg border transition ${
                      selectedId === inf.id ? 'border-orange-600 bg-orange-900/10' : 'border-gray-700 hover:border-gray-500'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                        style={{ backgroundColor: inf.avatarColor }}>
                        {inf.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-white font-semibold truncate">{inf.name}</p>
                        <p className="text-gray-500 text-xs truncate">{inf.platforms.map((p) => PLATFORM_LABELS[p]).join(' · ')}</p>
                      </div>
                      <span className={`ml-auto rtl:mr-auto rtl:ml-0 text-xs px-2 py-0.5 rounded ${
                        inf.status === 'active' ? 'bg-green-900/40 text-green-400' : 'bg-gray-700 text-gray-400'
                      }`}>{inf.status}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {selected && (
              <div className={card}>
                <h3 className="text-white font-bold mb-3">{selected.name}</h3>
                <p className="text-gray-400 text-sm mb-3">{selected.bio}</p>
                <p className="text-orange-400/80 text-xs mb-2">{selected.visualVibe}</p>
                <p className="text-gray-500 text-xs mb-4">{selected.dialect}</p>
                <div className="space-y-2 text-sm">
                  <p className="text-gray-400"><span className="text-orange-400">{t('inf.registry.hooks')}:</span> {selected.hooks.join(' · ')}</p>
                  <p className="text-gray-400"><span className="text-green-400">DO:</span> {selected.dos.join(' · ')}</p>
                  <p className="text-gray-400"><span className="text-red-400">DON'T:</span> {selected.donts.join(' · ')}</p>
                </div>
                <button onClick={() => setView('task')} className={accentBtn + ' mt-4 w-full text-sm'}>
                  {t('inf.assignTask')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TASK ASSIGNMENT */}
        {view === 'task' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className={card}>
              <h3 className="text-white font-bold mb-3">{t('inf.task.title')}</h3>
              <label className="text-gray-400 text-xs block mb-1">{t('inf.task.influencer')}</label>
              <select className={input + ' mb-3'} value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value || null)}>
                <option value="">—</option>
                {influencers.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>

              <label className="text-gray-400 text-xs block mb-1">{t('inf.task.type')}</label>
              <div className="flex gap-2 mb-3">
                {(['carousel', 'youtube'] as const).map((tp) => (
                  <button key={tp} onClick={() => setTaskType(tp)}
                    className={`flex-1 py-2 rounded-lg text-sm border transition ${
                      taskType === tp ? 'border-orange-600 bg-orange-900/20 text-orange-300' : 'border-gray-700 text-gray-400'
                    }`}>
                    {tp === 'carousel' ? t('inf.task.carousel') : 'YouTube'}
                  </button>
                ))}
              </div>

              {taskType === 'youtube' && (
                <label className="flex items-center gap-2 text-sm text-gray-400 mb-3">
                  <input type="checkbox" checked={isShort} onChange={(e) => setIsShort(e.target.checked)} className="accent-orange-500" />
                  YouTube Short
                </label>
              )}

              <label className="text-gray-400 text-xs block mb-1">{t('inf.task.brief')}</label>
              <textarea className={input + ' h-28 mb-3'} value={brief} onChange={(e) => setBrief(e.target.value)}
                placeholder={t('inf.task.briefPlaceholder')} />

              <button onClick={assignTask} disabled={!selected || !brief.trim() || generating}
                className={accentBtn + ' w-full flex items-center justify-center gap-2 disabled:opacity-50'}>
                {generating ? <Spinner className="w-4 h-4" /> : null}
                {generating ? t('inf.task.generating') : t('inf.task.run')}
              </button>
              <p className="text-gray-600 text-xs mt-2">{t('inf.task.copilotNote')}</p>
            </div>

            <div className={card}>
              <h3 className="text-white font-bold mb-3">{t('inf.task.queue')}</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {listTasks(selectedId ?? undefined).map((task) => (
                  <button key={task.id} onClick={() => {
                    setSelectedTaskId(task.id);
                    if (task.type === 'carousel' && task.result) setView('editor');
                  }}
                    className="w-full text-left rtl:text-right p-2 rounded-lg border border-gray-700 hover:border-orange-800 transition">
                    <p className="text-white text-sm truncate">{task.brief}</p>
                    <div className="flex gap-2 mt-1">
                      <span className="text-xs text-gray-500">{task.type}</span>
                      <span className={`text-xs ${task.generatedBy === 'fallback' ? 'text-amber-400' : 'text-orange-400'}`}>
                        {task.generatedBy ?? task.status}
                      </span>
                    </div>
                  </button>
                ))}
                {selectedTask?.type === 'youtube' && selectedTask.result && !('slides' in selectedTask.result) && (
                  <div className="mt-4 p-3 border border-orange-900/30 rounded-lg bg-gray-900/50">
                    <p className="text-orange-300 text-sm font-bold mb-2">YouTube {selectedTask.result.isShort ? 'Short' : 'Video'}</p>
                    <p className="text-white text-sm font-medium">{selectedTask.result.title}</p>
                    <pre className="text-gray-400 text-xs mt-2 whitespace-pre-wrap max-h-40 overflow-y-auto">{selectedTask.result.script}</pre>
                    <p className="text-gray-500 text-xs mt-2">{selectedTask.result.description}</p>
                  </div>
                )}
                {listTasks(selectedId ?? undefined).length === 0 && (
                  <p className="text-gray-500 text-sm">{t('inf.task.empty')}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* REVIEW BOARD */}
        {(view === 'review' || view === 'editor') && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              {([
                ['all', t('inf.review.all')],
                ['review', t('inf.review.pending')],
                ['scheduled', t('inf.review.scheduled')],
                ['published', t('inf.review.published')],
              ] as const).map(([col, label]) => (
                <button key={col} onClick={() => setReviewCol(col)}
                  className={`px-3 py-1 rounded-full text-xs border transition ${
                    reviewCol === col ? 'border-orange-600 text-orange-300 bg-orange-900/20' : 'border-gray-700 text-gray-400'
                  }`}>{label}</button>
              ))}
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              {/* Task list */}
              <div className={card + ' lg:col-span-1 max-h-96 overflow-y-auto'}>
                {reviewTasks.map((task) => (
                  <button key={task.id} onClick={() => { setSelectedTaskId(task.id); setView('editor'); }}
                    className={`w-full p-3 mb-2 rounded-lg border text-left rtl:text-right transition ${
                      selectedTaskId === task.id ? 'border-orange-600 bg-orange-900/10' : 'border-gray-700'
                    }`}>
                    <p className="text-white text-sm font-medium truncate">
                      {(task.result as CarouselResult)?.title ?? task.brief}
                    </p>
                    <p className="text-gray-500 text-xs mt-1">{task.status} · {task.generatedBy ?? '—'}</p>
                  </button>
                ))}
                {reviewTasks.length === 0 && <p className="text-gray-500 text-sm">{t('inf.review.empty')}</p>}
              </div>

              {/* Slide editor + preview */}
              {view === 'editor' && carouselResult && (
                <div className="lg:col-span-2 grid md:grid-cols-2 gap-4">
                  <div className={card}>
                    <h3 className="text-white font-bold mb-3">{t('inf.editor.title')} ({editingSlideIdx + 1}/{carouselResult.slides.length})</h3>
                    {selectedTask?.generatedBy === 'fallback' && (
                      <p className="text-amber-400 text-xs mb-2 bg-amber-900/20 px-2 py-1 rounded">⚠ Fallback template — Copilot CLI unavailable</p>
                    )}
                    <div className="flex gap-1 mb-3 overflow-x-auto">
                      {carouselResult.slides.map((_, i) => (
                        <button key={i} onClick={() => setEditingSlideIdx(i)}
                          className={`w-8 h-8 rounded text-xs shrink-0 ${editingSlideIdx === i ? 'bg-orange-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                          {i + 1}
                        </button>
                      ))}
                    </div>
                    {(['intro', 'line1', 'hero', 'line2', 'badge'] as const).map((field) => (
                      <div key={field} className="mb-2">
                        <label className="text-gray-500 text-xs">{field}</label>
                        <input className={input} value={carouselResult.slides[editingSlideIdx][field]}
                          onChange={(e) => updateSlideField(field, e.target.value)} />
                      </div>
                    ))}
                    <textarea className={input + ' h-20 mt-2'} value={carouselResult.caption}
                      onChange={(e) => {
                        if (!selectedTaskId) return;
                        updateTask(selectedTaskId, { result: { ...carouselResult, caption: e.target.value } });
                        refresh();
                      }} />
                    <div className="flex gap-2 mt-3 flex-wrap">
                      <button onClick={() => exportCarouselZip(carouselResult)} className={accentBtn + ' text-xs'}>{t('inf.export')}</button>
                      <button onClick={() => downloadCaption(carouselResult.caption)} className="text-xs px-3 py-2 border border-gray-600 rounded-lg text-gray-300 hover:border-orange-600">{t('inf.exportCaption')}</button>
                    </div>
                  </div>

                  {/* Live white preview */}
                  <div className={card + ' flex flex-col items-center'}>
                    <p className="text-gray-400 text-xs mb-2">{t('inf.editor.preview')}</p>
                    <div className="bg-white rounded-xl overflow-hidden shadow-2xl w-full max-w-xs aspect-[4/5]">
                      <img
                        src={renderSlidePreview(carouselResult.slides[editingSlideIdx])}
                        alt="slide preview"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-orange-400 text-sm mt-3 font-medium">{carouselResult.hook}</p>
                  </div>
                </div>
              )}

              {/* Schedule panel */}
              {view === 'editor' && carouselResult && (
                <div className={card + ' lg:col-span-3'}>
                  <h3 className="text-white font-bold mb-3">{t('inf.schedule.title')} (Blotato stub)</h3>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {BLOTATO_PLATFORMS.map((p) => (
                      <label key={p.id} className="flex items-center gap-1 text-sm text-gray-400">
                        <input type="checkbox" className="accent-orange-500"
                          checked={schedulePlatforms.includes(p.id)}
                          onChange={(e) => {
                            setSchedulePlatforms(e.target.checked
                              ? [...schedulePlatforms, p.id]
                              : schedulePlatforms.filter((x) => x !== p.id));
                          }} />
                        {isAr ? p.labelAr : p.label}
                      </label>
                    ))}
                  </div>
                  <input type="datetime-local" className={input + ' max-w-xs mb-3'} value={scheduleAt}
                    onChange={(e) => setScheduleAt(e.target.value ? new Date(e.target.value).toISOString() : '')} />
                  <button onClick={handleSchedule} className={accentBtn + ' text-sm'}>{t('inf.schedule.send')}</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* NEWS SOURCES */}
        {view === 'sources' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className={card}>
              <div className="flex justify-between mb-3">
                <h3 className="text-white font-bold">{t('inf.sources.title')}</h3>
                <button onClick={async () => { await fetchAllSources(); refresh(); }} className={accentBtn + ' text-xs'}>
                  {t('inf.sources.fetch')}
                </button>
              </div>
              <div className="space-y-2 mb-4">
                {sources.map((s) => (
                  <div key={s.id} className="p-3 border border-gray-700 rounded-lg">
                    <div className="flex justify-between">
                      <p className="text-white text-sm font-medium">{s.name}</p>
                      <button onClick={() => { removeSource(s.id); refresh(); }} className="text-red-400 text-xs">✕</button>
                    </div>
                    <p className="text-gray-500 text-xs truncate">{s.url}</p>
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {s.tags.map((tag) => <span key={tag} className="text-xs bg-orange-900/30 text-orange-300 px-2 py-0.5 rounded">{tag}</span>)}
                    </div>
                    {s.lastHeadline && <p className="text-gray-400 text-xs mt-1">{s.lastHeadline}</p>}
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-gray-700 pt-3">
                <input className={input} placeholder={t('inf.sources.name')} value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} />
                <input className={input} placeholder="URL" value={newSourceUrl} onChange={(e) => setNewSourceUrl(e.target.value)} />
                <button onClick={() => {
                  if (newSourceName && newSourceUrl) {
                    addSource(newSourceName, newSourceUrl, ['تجارة']);
                    setNewSourceName(''); setNewSourceUrl(''); refresh();
                  }
                }} className={accentBtn + ' w-full text-sm'}>{t('inf.sources.add')}</button>
              </div>
            </div>

            <div className={card}>
              <div className="flex justify-between mb-3">
                <h3 className="text-white font-bold">{t('inf.trends.title')}</h3>
                <button onClick={async () => { await refreshTrendRadar(); refresh(); }} className={accentBtn + ' text-xs'}>
                  {t('inf.trends.refresh')}
                </button>
              </div>
              <div className="space-y-2">
                {trends.map((tr) => (
                  <div key={tr.id} className="p-3 border border-gray-700 rounded-lg flex justify-between gap-2">
                    <div>
                      <p className="text-white text-sm">{tr.topic}</p>
                      <p className="text-gray-500 text-xs">{tr.source}</p>
                    </div>
                    <button onClick={() => handleTrendRewrite(tr.topic)} disabled={!selected}
                      className="text-orange-400 text-xs whitespace-nowrap hover:text-orange-300 disabled:opacity-40">
                      {t('inf.trends.rewrite')}
                    </button>
                  </div>
                ))}
                {trends.length === 0 && <p className="text-gray-500 text-sm">{t('inf.trends.empty')}</p>}
              </div>
            </div>
          </div>
        )}

        {/* DIALECT / BANNED WORDS */}
        {view === 'dialect' && (
          <div className={card}>
            <h3 className="text-white font-bold mb-3">{t('inf.dialect.title')}</h3>
            <p className="text-gray-400 text-sm mb-4">{t('inf.dialect.hint')}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 text-xs border-b border-gray-700">
                    <th className="py-2 text-right rtl:text-right">{t('inf.dialect.banned')}</th>
                    <th className="py-2 text-right">{t('inf.dialect.replace')}</th>
                    <th className="py-2 text-right">{t('inf.dialect.note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {dialectTable.map((row, i) => (
                    <tr key={i} className="border-b border-gray-800">
                      <td className="py-2">
                        <input className={input} value={row.banned}
                          onChange={(e) => {
                            const next = [...dialectTable];
                            next[i] = { ...row, banned: e.target.value };
                            setDialectTable(next);
                          }} />
                      </td>
                      <td className="py-2">
                        <input className={input} value={row.replacement}
                          onChange={(e) => {
                            const next = [...dialectTable];
                            next[i] = { ...row, replacement: e.target.value };
                            setDialectTable(next);
                          }} />
                      </td>
                      <td className="py-2 text-gray-500 text-xs">{row.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button onClick={() => { saveDialectTable(dialectTable); refresh(); }} className={accentBtn + ' mt-4 text-sm'}>
              {t('inf.dialect.save')}
            </button>
            <p className="text-gray-600 text-xs mt-2">{t('inf.dialect.preview')}: {applyDialect('كيف حالك؟ هذا جيد جداً')}</p>
          </div>
        )}

        {/* ANALYTICS + INTEGRATIONS */}
        {view === 'analytics' && selected && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className={card}>
              <h3 className="text-white font-bold mb-3">{t('inf.analytics.title')} — {selected.name}</h3>
              {(() => {
                const m = getDemoMetrics(selected.id);
                return (
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    {([
                      [t('inf.analytics.followers'), m.followers],
                      [t('inf.analytics.saves'), m.saves],
                      [t('inf.analytics.shares'), m.shares],
                      [t('inf.analytics.impressions'), m.impressions],
                    ] as const).map(([label, val]) => (
                      <div key={label} className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
                        <p className="text-gray-500 text-xs">{label}</p>
                        <p className="text-orange-400 text-xl font-bold">{val.toLocaleString('ar-KW')}</p>
                      </div>
                    ))}
                  </div>
                );
              })()}
              <h4 className="text-gray-400 text-sm mb-2">{t('inf.analytics.decisions')}</h4>
              <div className="space-y-2">
                {buildDecisionCards(getDemoMetrics(selected.id)).map((dc) => (
                  <div key={dc.id} className="p-3 border border-orange-900/30 rounded-lg bg-orange-900/5">
                    <p className="text-orange-300 text-sm font-medium">{dc.title}</p>
                    <p className="text-gray-400 text-xs mt-1">{dc.insight}</p>
                    <p className="text-white text-xs mt-1">→ {dc.action}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={card}>
              <h3 className="text-white font-bold mb-3">{t('inf.integrations.title')}</h3>
              <div className="space-y-2">
                {loadIntegrations().map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between p-3 border border-gray-700 rounded-lg">
                    <div>
                      <p className="text-white text-sm">{slot.label}</p>
                      <p className="text-gray-500 text-xs">{slot.note}</p>
                    </div>
                    <button onClick={() => toggleIntegration(slot.id)}
                      className={`text-xs px-3 py-1 rounded-full border ${
                        slot.connected ? 'border-green-600 text-green-400' : 'border-gray-600 text-gray-400'
                      }`}>
                      {slot.connected ? t('inf.integrations.connected') : t('inf.integrations.connect')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === 'analytics' && !selected && (
          <p className="text-gray-500 text-sm">{t('inf.analytics.pickInfluencer')}</p>
        )}
      </div>
    </div>
  );
};

export default InfluencersHub;
