import React, { useEffect, useState } from 'react';
import { AssetRecord, AssetType, listAssets, deleteAsset, updateAsset, matchesQuery, stripMarkdown } from '../services/library';
import { PublishDraft } from '../services/connectors/types';
import PublishSheet from './PublishSheet';
import { useI18n, TranslationKey } from '../i18n';

type Filter = 'all' | AssetType;

const FILTERS: { id: Filter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'library.all' },
  { id: 'text', labelKey: 'library.text' },
  { id: 'image', labelKey: 'library.image' },
  { id: 'audio', labelKey: 'library.audio' },
  { id: 'video', labelKey: 'library.video' },
];

const typeBadge: Record<AssetType, string> = {
  text: 'bg-blue-900/40 text-blue-300 border-blue-800',
  image: 'bg-cyan-900/40 text-cyan-300 border-cyan-800',
  audio: 'bg-purple-900/40 text-purple-300 border-purple-800',
  video: 'bg-indigo-900/40 text-indigo-300 border-indigo-800',
};

const extFor = (asset: AssetRecord): string => {
  if (asset.type === 'text') return 'txt';
  if (asset.mime.includes('wav')) return 'wav';
  if (asset.mime.includes('webm')) return 'webm';
  if (asset.mime.includes('png')) return 'png';
  if (asset.mime.includes('mp4')) return 'mp4';
  return 'jpg';
};

/** Builds a publish draft from a library asset: text becomes the caption; binary assets attach as media. */
const draftFromAsset = (asset: AssetRecord): PublishDraft => ({
  text: typeof asset.data === 'string' ? asset.data : asset.prompt,
  hashtags: asset.tags ?? [],
  platforms: ['instagram'],
  scheduledAt: null,
  media:
    typeof asset.data === 'string'
      ? null
      : {
          blob: asset.data,
          mime: asset.mime,
          name: `creativeos-${asset.type}-${asset.id.slice(0, 8)}.${extFor(asset)}`,
        },
  sourceAssetId: asset.id,
});

interface CardProps {
  asset: AssetRecord;
  url: string | null;
  onOpen: () => void;
  onDelete: () => void;
  onPublish: () => void;
  t: (key: TranslationKey) => string;
}

const AssetCard: React.FC<CardProps> = ({ asset, url, onOpen, onDelete, onPublish, t }) => (
  <div className="bg-gray-800/50 border border-gray-700 rounded-xl overflow-hidden flex flex-col group hover:border-gray-500 transition">
    <button onClick={onOpen} aria-label={asset.prompt || asset.type} className="aspect-square bg-gray-900 flex items-center justify-center overflow-hidden relative">
      {asset.type === 'image' && url && <img src={url} alt={asset.prompt} className="w-full h-full object-cover" />}
      {asset.type === 'video' && url && <video src={url} muted className="w-full h-full object-cover" />}
      {asset.type === 'audio' && (
        <svg className="w-12 h-12 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"></path></svg>
      )}
      {asset.type === 'text' && (
        <p className="p-4 text-xs text-gray-400 line-clamp-6 text-left rtl:text-right whitespace-pre-wrap">
          {typeof asset.data === 'string' ? stripMarkdown(asset.data) : ''}
        </p>
      )}
    </button>
    <div className="p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${typeBadge[asset.type]}`}>{asset.type}</span>
        <span className="text-[10px] text-gray-500 font-mono">{new Date(asset.createdAt).toLocaleDateString()}</span>
      </div>
      <p className="text-xs text-gray-400 line-clamp-2" title={asset.prompt}>{asset.prompt || '—'}</p>
      {asset.tags && asset.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {asset.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-gray-700/60 text-gray-300">#{tag}</span>
          ))}
        </div>
      )}
      <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition">
        <button
          onClick={onPublish}
          className="text-[11px] px-2 py-1 rounded border border-blue-900 text-blue-400 hover:bg-blue-900/30 transition"
        >
          {t('publish.action')}
        </button>
        <button
          onClick={onDelete}
          className="text-[11px] px-2 py-1 rounded border border-red-900 text-red-400 hover:bg-red-900/30 transition"
        >
          {t('library.delete')}
        </button>
      </div>
    </div>
  </div>
);

const Library: React.FC = () => {
  const { t } = useI18n();
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<AssetRecord | null>(null);
  const [publishAsset, setPublishAsset] = useState<AssetRecord | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [shareFlash, setShareFlash] = useState(false);

  const refresh = async () => {
    const list = await listAssets(filter === 'all' ? undefined : filter);
    setAssets(list);
    setUrls((prev) => {
      const next: Record<string, string> = {};
      for (const a of list) {
        if (typeof a.data !== 'string') {
          next[a.id] = prev[a.id] ?? URL.createObjectURL(a.data);
        }
      }
      return next;
    });
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener('creativeos:library-changed', handler);
    return () => window.removeEventListener('creativeos:library-changed', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const handleDelete = async (id: string) => {
    await deleteAsset(id);
    if (selected?.id === id) setSelected(null);
  };

  const handleDownload = (asset: AssetRecord) => {
    const a = document.createElement('a');
    if (typeof asset.data === 'string') {
      a.href = URL.createObjectURL(new Blob([asset.data], { type: 'text/plain' }));
    } else {
      a.href = urls[asset.id];
    }
    a.download = `creativeos-${asset.type}-${asset.id.slice(0, 8)}.${extFor(asset)}`;
    a.click();
  };

  const flashShared = () => {
    setShareFlash(true);
    setTimeout(() => setShareFlash(false), 1800);
  };

  const handleShare = async (asset: AssetRecord) => {
    const title = 'CreativeOS';
    try {
      if (typeof asset.data === 'string') {
        if (navigator.share) {
          await navigator.share({ title, text: asset.data });
        } else {
          await navigator.clipboard.writeText(asset.data);
          flashShared();
        }
        return;
      }
      const file = new File([asset.data], `creativeos-${asset.type}-${asset.id.slice(0, 8)}.${extFor(asset)}`, { type: asset.mime });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, files: [file] });
      } else {
        handleDownload(asset);
      }
    } catch (err) {
      // User cancelled the share sheet — not an error.
      if ((err as Error)?.name === 'AbortError') return;
      if (typeof asset.data === 'string') {
        try {
          await navigator.clipboard.writeText(asset.data);
          flashShared();
        } catch { handleDownload(asset); }
      } else {
        handleDownload(asset);
      }
    }
  };

  const handleAddTag = async (asset: AssetRecord) => {
    const tag = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (!tag) return;
    const tags = Array.from(new Set([...(asset.tags ?? []), tag]));
    const next = await updateAsset(asset.id, { tags });
    if (next) setSelected(next);
    setTagInput('');
  };

  const handleRemoveTag = async (asset: AssetRecord, tag: string) => {
    const tags = (asset.tags ?? []).filter((x) => x !== tag);
    const next = await updateAsset(asset.id, { tags });
    if (next) setSelected(next);
  };

  const visible = assets.filter((a) => matchesQuery(a, query));

  return (
    <div className="h-full flex flex-col animate-fade-in overflow-hidden">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">{t('library.title')}</h2>
          <p className="text-gray-400 text-sm">{t('library.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('library.search')}
            aria-label={t('library.search')}
            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none w-44"
          />
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                filter === f.id
                  ? 'bg-blue-600/10 text-blue-400 border-blue-900'
                  : 'border-gray-700 text-gray-400 hover:text-white hover:border-gray-500'
              }`}
            >
              {t(f.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex-grow flex items-center justify-center text-gray-500 text-sm">
          {query.trim() ? t('library.noResults') : t('library.empty')}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 overflow-y-auto pb-6">
          {visible.map((asset) => (
            <AssetCard
              key={asset.id}
              asset={asset}
              url={urls[asset.id] ?? null}
              onOpen={() => { setSelected(asset); setTagInput(''); }}
              onDelete={() => handleDelete(asset.id)}
              onPublish={() => setPublishAsset(asset)}
              t={t}
            />
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={() => setSelected(null)}>
          <div className="bg-gray-900 border border-gray-700 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
              <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${typeBadge[selected.type]}`}>{selected.type} · {selected.model}</span>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-white text-sm">{t('library.close')} ✕</button>
            </div>
            <div className="p-6 overflow-y-auto flex-grow flex items-center justify-center">
              {selected.type === 'image' && urls[selected.id] && <img src={urls[selected.id]} alt={selected.prompt} className="max-h-[55vh] rounded-lg" />}
              {selected.type === 'video' && urls[selected.id] && <video src={urls[selected.id]} controls autoPlay loop className="max-h-[55vh] rounded-lg" />}
              {selected.type === 'audio' && urls[selected.id] && <audio src={urls[selected.id]} controls className="w-full" />}
              {selected.type === 'text' && (
                <pre className="whitespace-pre-wrap text-sm text-gray-300 font-sans w-full">{typeof selected.data === 'string' ? selected.data : ''}</pre>
              )}
            </div>
            <div className="p-4 border-t border-gray-800 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(selected.tags ?? []).map((tag) => (
                  <button
                    key={tag}
                    onClick={() => handleRemoveTag(selected, tag)}
                    title={t('library.removeTag')}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-gray-800 border border-gray-700 text-gray-300 hover:border-red-800 hover:text-red-400 transition"
                  >
                    #{tag} ✕
                  </button>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleAddTag(selected); }}
                  placeholder={t('library.addTag')}
                  aria-label={t('library.addTag')}
                  className="bg-gray-900 border border-gray-700 rounded-full px-3 py-0.5 text-[11px] text-white placeholder-gray-500 focus:ring-1 focus:ring-blue-500 outline-none w-28"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-gray-500 line-clamp-1" title={selected.prompt}>{selected.prompt}</p>
                <div className="flex gap-2 shrink-0 items-center">
                  {shareFlash && <span className="text-[11px] text-green-400">{t('library.copied')}</span>}
                  <button onClick={() => setPublishAsset(selected)} className="text-xs px-3 py-1.5 rounded border border-blue-900 text-blue-400 hover:bg-blue-900/30 transition">{t('publish.action')}</button>
                  <button onClick={() => handleShare(selected)} className="text-xs px-3 py-1.5 rounded border border-gray-600 text-gray-300 hover:text-white transition">{t('library.share')}</button>
                  <button onClick={() => handleDownload(selected)} className="text-xs px-3 py-1.5 rounded border border-gray-600 text-gray-300 hover:text-white transition">{t('library.download')}</button>
                  <button onClick={() => handleDelete(selected.id)} className="text-xs px-3 py-1.5 rounded border border-red-900 text-red-400 hover:bg-red-900/30 transition">{t('library.delete')}</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {publishAsset && (
        <PublishSheet
          draft={draftFromAsset(publishAsset)}
          asset={publishAsset}
          onClose={() => setPublishAsset(null)}
        />
      )}
    </div>
  );
};

export default Library;
