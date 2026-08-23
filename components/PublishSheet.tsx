import React, { useMemo, useState } from 'react';
import { AssetRecord } from '../services/library';
import { getWebhooks, isMetricoolConfigured, WebhookTarget } from '../services/config';
import {
  ConnectorResult,
  NETWORKS,
  PublishDraft,
  SocialNetwork,
} from '../services/connectors/types';
import { schedulePost } from '../services/connectors/metricool';
import { buildPayload, send } from '../services/connectors/webhook';
import {
  canShareText,
  draftFile,
  intentLinks,
  shareNative,
} from '../services/connectors/share';
import { useI18n } from '../i18n';

type Pane = 'metricool' | 'webhook' | 'share';

const NETWORK_LABELS: Record<SocialNetwork, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  twitter: 'X / Twitter',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  threads: 'Threads',
};

const paneBtn = (active: boolean) =>
  `px-4 py-2 rounded-lg text-sm font-medium border transition ${
    active
      ? 'bg-blue-600/10 text-blue-400 border-blue-800'
      : 'border-gray-700 text-gray-400 hover:text-white hover:border-gray-500'
  }`;

const chipBtn = (active: boolean) =>
  `px-3 py-1.5 rounded-full text-xs border transition ${
    active
      ? 'bg-blue-600/10 text-blue-300 border-blue-800'
      : 'border-gray-700 text-gray-400 hover:text-white hover:border-gray-500'
  }`;

const actionBtn =
  'bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition';
const ghostBtn =
  'text-xs px-3 py-1.5 rounded border border-gray-600 text-gray-300 hover:text-white transition';

/** datetime-local value for "in one hour", minute precision. */
const defaultWhen = (): string => {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

interface PublishSheetProps {
  draft: PublishDraft;
  asset?: AssetRecord | null;
  onClose: () => void;
}

const PublishSheet: React.FC<PublishSheetProps> = ({ draft, asset, onClose }) => {
  const { t } = useI18n();
  const initialCaption = useMemo(() => {
    const tags = draft.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
    return tags && !draft.text.includes(tags) ? `${draft.text}\n\n${tags}` : draft.text;
  }, [draft]);

  const [pane, setPane] = useState<Pane>('metricool');
  const [caption, setCaption] = useState(initialCaption);
  const [platforms, setPlatforms] = useState<SocialNetwork[]>(
    draft.platforms.length > 0 ? draft.platforms : ['instagram']
  );
  const [when, setWhen] = useState(draft.scheduledAt ?? defaultWhen());
  const [asDraft, setAsDraft] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ConnectorResult | null>(null);
  const hooks = useMemo(() => getWebhooks(), []);
  const [hookId, setHookId] = useState(hooks[0]?.id ?? '');
  const [copied, setCopied] = useState(false);

  const mcReady = isMetricoolConfigured();
  const currentDraft = (): PublishDraft => ({
    text: caption,
    hashtags: [],
    platforms,
    scheduledAt: when || null,
    media: draft.media ?? null,
    sourceAssetId: draft.sourceAssetId,
  });

  const switchPane = (p: Pane) => {
    setPane(p);
    setResult(null);
  };

  const togglePlatform = (n: SocialNetwork) =>
    setPlatforms((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));

  const openSettings = () => {
    onClose();
    window.dispatchEvent(new CustomEvent('creativeos:navigate', { detail: 'SETTINGS' }));
  };

  const handleMetricool = async () => {
    setBusy(true);
    setResult(null);
    const res = await schedulePost(currentDraft(), asDraft);
    setBusy(false);
    setResult(res);
  };

  const handleWebhook = async () => {
    const target = hooks.find((h) => h.id === hookId);
    if (!target) return;
    setBusy(true);
    setResult(null);
    const payload = await buildPayload(currentDraft(), asset ?? null);
    const res = await send(target, payload);
    setBusy(false);
    setResult(res);
  };

  const handleNativeShare = async () => {
    try {
      await shareNative(currentDraft());
    } catch (err) {
      setResult({ ok: false, message: (err as Error)?.message ?? String(err) });
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable */ }
  };

  const handleDownloadMedia = () => {
    const file = draftFile(currentDraft());
    if (!file) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
  };

  const notConfigured = (
    <div className="text-center py-6">
      <p className="text-sm text-gray-400 mb-4">{t('publish.notConfigured')}</p>
      <button onClick={openSettings} className={actionBtn}>
        {t('publish.openSettings')}
      </button>
    </div>
  );

  const resultStrip = result && (
    <p
      role="status"
      className={`text-xs rounded-lg px-3 py-2 border ${
        result.ok
          ? result.unconfirmed
            ? 'text-amber-300 border-amber-900 bg-amber-900/20'
            : 'text-green-400 border-green-900 bg-green-900/20'
          : 'text-red-400 border-red-900 bg-red-900/20'
      }`}
    >
      {result.message}
    </p>
  );

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      data-testid="publish-sheet"
    >
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-gray-800 flex items-center justify-between">
          <h3 className="text-white font-bold">{t('publish.title')}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-sm" aria-label={t('library.close')}>
            ✕
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Pane switcher */}
          <div className="flex gap-2">
            <button onClick={() => switchPane('metricool')} className={paneBtn(pane === 'metricool')}>
              {t('publish.tab.metricool')}
            </button>
            <button onClick={() => switchPane('webhook')} className={paneBtn(pane === 'webhook')}>
              {t('publish.tab.webhook')}
            </button>
            <button onClick={() => switchPane('share')} className={paneBtn(pane === 'share')}>
              {t('publish.tab.share')}
            </button>
          </div>

          {/* Caption */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">{t('publish.caption')}</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={5}
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-3 py-2.5 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y"
            />
            {draft.media && (
              <p className="text-[11px] text-gray-500 mt-1">
                ✓ {t('publish.mediaAttached')} — {draft.media.name}
              </p>
            )}
          </div>

          {/* Metricool pane */}
          {pane === 'metricool' &&
            (!mcReady ? (
              notConfigured
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-400 mb-2">{t('publish.platforms')}</p>
                  <div className="flex flex-wrap gap-2">
                    {NETWORKS.map((n) => (
                      <button key={n} onClick={() => togglePlatform(n)} className={chipBtn(platforms.includes(n))}>
                        {NETWORK_LABELS[n]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="text-xs text-gray-400">
                    {t('publish.when')}
                    <input
                      type="datetime-local"
                      value={when}
                      onChange={(e) => setWhen(e.target.value)}
                      className="block mt-1 bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none mt-4">
                    <input
                      type="checkbox"
                      checked={asDraft}
                      onChange={(e) => setAsDraft(e.target.checked)}
                      className="accent-blue-600 w-4 h-4"
                    />
                    {t('publish.asDraft')}
                  </label>
                </div>
                {draft.media && <p className="text-[11px] text-amber-300/80">{t('publish.mediaNote')}</p>}
                {resultStrip}
                <button
                  onClick={handleMetricool}
                  disabled={busy || platforms.length === 0 || !caption.trim()}
                  className={actionBtn}
                >
                  {busy ? t('publish.sending') : t('publish.send')}
                </button>
              </div>
            ))}

          {/* Webhook pane */}
          {pane === 'webhook' &&
            (hooks.length === 0 ? (
              notConfigured
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-400 mb-2">{t('publish.target')}</p>
                  <div className="flex flex-wrap gap-2">
                    {hooks.map((h: WebhookTarget) => (
                      <button key={h.id} onClick={() => setHookId(h.id)} className={chipBtn(hookId === h.id)}>
                        {h.name}
                      </button>
                    ))}
                  </div>
                </div>
                {resultStrip}
                <button
                  onClick={handleWebhook}
                  disabled={busy || !hookId || !caption.trim()}
                  className={actionBtn}
                  data-testid="webhook-send"
                >
                  {busy ? t('publish.sending') : t('publish.send')}
                </button>
              </div>
            ))}

          {/* Share pane */}
          {pane === 'share' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {canShareText() && (
                  <button onClick={handleNativeShare} className={actionBtn}>
                    {t('publish.systemShare')}
                  </button>
                )}
                <button onClick={handleCopy} className={ghostBtn}>
                  {copied ? t('publish.copied') : t('publish.copyCaption')}
                </button>
                {draft.media && (
                  <button onClick={handleDownloadMedia} className={ghostBtn}>
                    {t('publish.downloadMedia')}
                  </button>
                )}
              </div>
              <div>
                <div className="flex flex-wrap gap-2">
                  {intentLinks(currentDraft()).map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={ghostBtn}
                    >
                      {link.label} ↗
                    </a>
                  ))}
                </div>
                <p className="text-[11px] text-gray-500 mt-2">{t('publish.intentHint')}</p>
              </div>
              {resultStrip}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PublishSheet;
