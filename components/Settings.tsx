import React, { useEffect, useState } from 'react';
import {
  getApiKey, setApiKey, isDemoMode,
  getAspectRatio, setAspectRatio, AspectRatio,
  getProviderId, setProviderId, ProviderId,
  getOpenAiKey, setOpenAiKey, getOpenAiBaseUrl, setOpenAiBaseUrl,
  getVoiceEngine, setVoiceEngine, VoiceEngine,
  getElevenLabsKey, setElevenLabsKey,
  getMetricoolToken, setMetricoolToken,
  getMetricoolUserId, setMetricoolUserId,
  getMetricoolBlogId, setMetricoolBlogId,
  getMetricoolBrandLabel, setMetricoolBrandLabel,
  getRelayUrl, setRelayUrl,
  getWebhooks, addWebhook, removeWebhook, WebhookTarget,
} from '../services/config';
import { checkConnection } from '../services/connectors/metricool';
import { sendTest } from '../services/connectors/webhook';
import { MetricoolBrand } from '../services/connectors/types';
import { useI18n } from '../i18n';

const LS_HAS_CUSTOM = 'creativeos.apiKey';

const sectionCls = 'bg-gray-800/50 border border-gray-700 rounded-xl p-6';
const inputCls = 'flex-grow bg-gray-900 border border-gray-600 rounded-lg px-4 py-2.5 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none';
const pillCls = (active: boolean) =>
  `py-3 rounded-lg border text-sm transition ${
    active
      ? 'bg-blue-600/10 text-blue-400 border-blue-800'
      : 'border-gray-600 text-gray-400 hover:text-white hover:border-gray-400'
  }`;

const smallBtnCls = 'border border-gray-600 text-gray-300 hover:text-white text-sm px-4 py-2.5 rounded-lg transition';
const primaryBtnCls = 'bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg transition';

const ConnectionsSection: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { t } = useI18n();
  const [tokenInput, setTokenInput] = useState('');
  const [hasToken, setHasToken] = useState(!!getMetricoolToken());
  const [userIdInput, setUserIdInput] = useState(getMetricoolUserId());
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [brands, setBrands] = useState<MetricoolBrand[]>([]);
  const [blogId, setBlogId] = useState(getMetricoolBlogId());
  const [brandLabel, setBrandLabel] = useState(getMetricoolBrandLabel());
  const [relayInput, setRelayInput] = useState(getRelayUrl());
  const [hooks, setHooks] = useState<WebhookTarget[]>(getWebhooks());
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whResults, setWhResults] = useState<Record<string, { ok: boolean; text: string }>>({});

  const saveMetricool = () => {
    if (tokenInput.trim()) {
      setMetricoolToken(tokenInput);
      setTokenInput('');
      setHasToken(true);
    }
    setMetricoolUserId(userIdInput);
    onSaved();
  };

  const clearMetricool = () => {
    setMetricoolToken('');
    setMetricoolBlogId('');
    setMetricoolBrandLabel('');
    setHasToken(false);
    setBlogId('');
    setBrandLabel('');
    setBrands([]);
    setCheckMsg(null);
    onSaved();
  };

  const handleCheck = async () => {
    saveMetricool();
    setChecking(true);
    setCheckMsg(null);
    const res = await checkConnection();
    setChecking(false);
    setCheckMsg({ ok: res.ok, text: res.message });
    if (res.ok && res.brands) {
      setBrands(res.brands);
      // Auto-select when there is exactly one brand and none chosen yet.
      if (res.brands.length === 1 && !getMetricoolBlogId()) pickBrand(res.brands[0]);
    }
  };

  const pickBrand = (b: MetricoolBrand) => {
    setMetricoolBlogId(b.id);
    setMetricoolBrandLabel(b.label);
    setBlogId(b.id);
    setBrandLabel(b.label);
    onSaved();
  };

  const saveRelay = () => {
    setRelayUrl(relayInput);
    setRelayInput(getRelayUrl());
    onSaved();
  };

  const handleAddHook = () => {
    if (!whName.trim() || !whUrl.trim()) return;
    addWebhook(whName, whUrl);
    setHooks(getWebhooks());
    setWhName('');
    setWhUrl('');
    onSaved();
  };

  const handleRemoveHook = (id: string) => {
    removeWebhook(id);
    setHooks(getWebhooks());
    onSaved();
  };

  const handleTestHook = async (target: WebhookTarget) => {
    setWhResults((r) => ({ ...r, [target.id]: { ok: true, text: t('publish.sending') } }));
    const res = await sendTest(target);
    setWhResults((r) => ({ ...r, [target.id]: { ok: res.ok, text: res.message } }));
  };

  return (
    <section className={sectionCls} data-testid="connections-section">
      <h3 className="text-white font-bold mb-1">{t('conn.title')}</h3>
      <p className="text-xs text-gray-500 mb-5">{t('conn.hint')}</p>

      {/* Metricool */}
      <div className="mb-6">
        <h4 className="text-sm font-bold text-gray-200 mb-1">{t('conn.metricool')}</h4>
        <p className={`text-xs font-mono mb-3 ${hasToken ? 'text-green-400' : 'text-amber-400'}`}>
          {hasToken
            ? brandLabel
              ? `${t('settings.apiKey.set')} — ${brandLabel}`
              : t('settings.apiKey.set')
            : t('settings.apiKey.none')}
        </p>
        <div className="flex gap-2 mb-2">
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder={t('conn.metricool.token')}
            autoComplete="off"
            className={inputCls}
          />
          <input
            type="text"
            value={userIdInput}
            onChange={(e) => setUserIdInput(e.target.value)}
            placeholder={t('conn.metricool.userId')}
            autoComplete="off"
            className={`${inputCls} max-w-[140px]`}
          />
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <button
            onClick={handleCheck}
            disabled={checking || (!hasToken && !tokenInput.trim()) || !userIdInput.trim()}
            className={primaryBtnCls}
          >
            {checking ? t('conn.metricool.checking') : t('conn.metricool.check')}
          </button>
          {hasToken && (
            <button onClick={clearMetricool} className={smallBtnCls}>
              {t('settings.apiKey.clear')}
            </button>
          )}
          {checkMsg && (
            <span className={`text-xs ${checkMsg.ok ? 'text-green-400' : 'text-red-400'}`}>{checkMsg.text}</span>
          )}
        </div>
        {brands.length > 0 && (
          <div className="mt-3">
            <p className="text-xs text-gray-400 mb-2">{t('conn.metricool.brand')}</p>
            <div className="flex gap-2 flex-wrap">
              {brands.map((b) => (
                <button key={b.id} onClick={() => pickBrand(b)} className={`${pillCls(blogId === b.id)} px-4`}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="text-xs text-gray-500 mt-3">{t('conn.metricool.hint')}</p>
      </div>

      {/* Relay */}
      <div className="mb-6">
        <h4 className="text-sm font-bold text-gray-200 mb-2">{t('conn.relay')}</h4>
        <div className="flex gap-2">
          <input
            type="text"
            value={relayInput}
            onChange={(e) => setRelayInput(e.target.value)}
            placeholder="https://creativeos-relay.you.workers.dev"
            autoComplete="off"
            className={inputCls}
          />
          <button onClick={saveRelay} disabled={relayInput === getRelayUrl()} className={primaryBtnCls}>
            {t('conn.relay.save')}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">{t('conn.relay.hint')}</p>
      </div>

      {/* Webhooks */}
      <div>
        <h4 className="text-sm font-bold text-gray-200 mb-2">{t('conn.webhooks')}</h4>
        {hooks.length === 0 && <p className="text-xs text-gray-500 mb-3">{t('conn.webhooks.empty')}</p>}
        {hooks.length > 0 && (
          <ul className="space-y-2 mb-3">
            {hooks.map((h) => (
              <li key={h.id} className="bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex-grow min-w-0">
                    <p className="text-sm text-white truncate">{h.name}</p>
                    <p className="text-xs text-gray-500 font-mono truncate" dir="ltr">{h.url}</p>
                  </div>
                  <button onClick={() => handleTestHook(h)} className={`${smallBtnCls} !px-3 !py-1.5 text-xs`}>
                    {t('conn.webhooks.test')}
                  </button>
                  <button
                    onClick={() => handleRemoveHook(h.id)}
                    className={`${smallBtnCls} !px-3 !py-1.5 text-xs hover:!text-red-400 hover:!border-red-800`}
                  >
                    {t('conn.webhooks.remove')}
                  </button>
                </div>
                {whResults[h.id] && (
                  <p className={`text-xs mt-1.5 ${whResults[h.id].ok ? 'text-green-400' : 'text-red-400'}`}>
                    {whResults[h.id].text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            placeholder={t('conn.webhooks.name')}
            autoComplete="off"
            className={`${inputCls} max-w-[140px]`}
          />
          <input
            type="text"
            value={whUrl}
            onChange={(e) => setWhUrl(e.target.value)}
            placeholder="https://hooks.zapier.com/..."
            autoComplete="off"
            className={inputCls}
          />
          <button onClick={handleAddHook} disabled={!whName.trim() || !whUrl.trim()} className={primaryBtnCls}>
            {t('conn.webhooks.add')}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">{t('conn.webhooks.hint')}</p>
      </div>
    </section>
  );
};

const Settings: React.FC = () => {
  const { t, lang, setLang } = useI18n();
  const [provider, setProvider] = useState<ProviderId>(getProviderId());
  const [keyInput, setKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [openAiKeyInput, setOpenAiKeyInput] = useState('');
  const [hasOpenAiKey, setHasOpenAiKey] = useState(!!getOpenAiKey());
  const [baseUrlInput, setBaseUrlInput] = useState(getOpenAiBaseUrl());
  const [voiceEngine, setVoiceEngineState] = useState<VoiceEngine>(getVoiceEngine());
  const [elevenKeyInput, setElevenKeyInput] = useState('');
  const [hasElevenKey, setHasElevenKey] = useState(!!getElevenLabsKey());
  const [aspect, setAspect] = useState<AspectRatio>(getAspectRatio());
  const [savedFlash, setSavedFlash] = useState(false);

  const refreshKeyState = () => {
    try {
      setHasCustomKey(!!localStorage.getItem(LS_HAS_CUSTOM));
    } catch {
      setHasCustomKey(false);
    }
    setHasOpenAiKey(!!getOpenAiKey());
  };

  useEffect(() => {
    refreshKeyState();
  }, []);

  const flash = () => {
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1500);
  };

  const handleProvider = (id: ProviderId) => {
    setProvider(id);
    setProviderId(id);
    flash();
  };

  const handleSaveKey = () => {
    setApiKey(keyInput);
    setKeyInput('');
    refreshKeyState();
    flash();
  };

  const handleClearKey = () => {
    setApiKey('');
    refreshKeyState();
    flash();
  };

  const handleSaveOpenAi = () => {
    if (openAiKeyInput.trim()) setOpenAiKey(openAiKeyInput);
    setOpenAiBaseUrl(baseUrlInput);
    setOpenAiKeyInput('');
    setBaseUrlInput(getOpenAiBaseUrl());
    refreshKeyState();
    flash();
  };

  const handleClearOpenAi = () => {
    setOpenAiKey('');
    refreshKeyState();
    flash();
  };

  const handleVoiceEngine = (engine: VoiceEngine) => {
    setVoiceEngineState(engine);
    setVoiceEngine(engine);
    flash();
  };

  const handleSaveEleven = () => {
    setElevenLabsKey(elevenKeyInput);
    setElevenKeyInput('');
    setHasElevenKey(!!getElevenLabsKey());
    flash();
  };

  const handleClearEleven = () => {
    setElevenLabsKey('');
    setHasElevenKey(false);
    flash();
  };

  const handleAspect = (value: AspectRatio) => {
    setAspect(value);
    setAspectRatio(value);
    flash();
  };

  const envKeyPresent = !!(process.env.GEMINI_API_KEY || process.env.API_KEY);
  const geminiStatus = hasCustomKey
    ? t('settings.apiKey.set')
    : envKeyPresent
      ? t('settings.apiKey.envActive')
      : t('settings.apiKey.none');
  const openAiStatus = hasOpenAiKey ? t('settings.apiKey.set') : t('settings.apiKey.none');
  const statusColor = (ok: boolean) => (ok ? 'text-green-400' : 'text-amber-400');

  return (
    <div className="h-full overflow-y-auto animate-fade-in">
      <div className="max-w-2xl">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white tracking-tight">{t('settings.title')}</h2>
          {savedFlash && <span className="text-green-400 text-sm">{t('settings.saved')}</span>}
        </div>

        <div className="space-y-6">
          {/* Provider */}
          <section className={sectionCls}>
            <h3 className="text-white font-bold mb-3">{t('settings.provider')}</h3>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              <button onClick={() => handleProvider('gemini')} className={pillCls(provider === 'gemini')}>
                Google Gemini
              </button>
              <button onClick={() => handleProvider('openai')} className={pillCls(provider === 'openai')}>
                OpenAI
              </button>
              <button onClick={() => handleProvider('pollinations')} className={pillCls(provider === 'pollinations')}>
                {t('settings.pollinations')}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-3">{t('settings.provider.hint')}</p>
          </section>

          {/* Gemini API Key */}
          {provider === 'gemini' && (
            <section className={sectionCls}>
              <h3 className="text-white font-bold mb-1">{t('settings.apiKey')}</h3>
              <p className={`text-xs font-mono mb-3 ${statusColor(!isDemoMode() || !!getApiKey())}`}>{geminiStatus}</p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AIza..."
                  autoComplete="off"
                  className={inputCls}
                />
                <button
                  onClick={handleSaveKey}
                  disabled={!keyInput.trim()}
                  className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg transition"
                >
                  {t('settings.apiKey.save')}
                </button>
                {hasCustomKey && (
                  <button
                    onClick={handleClearKey}
                    className="border border-gray-600 text-gray-300 hover:text-white text-sm px-4 py-2.5 rounded-lg transition"
                  >
                    {t('settings.apiKey.clear')}
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-3">{t('settings.apiKey.hint')}</p>
            </section>
          )}

          {/* OpenAI settings */}
          {provider === 'openai' && (
            <section className={sectionCls}>
              <h3 className="text-white font-bold mb-1">{t('settings.openai.key')}</h3>
              <p className={`text-xs font-mono mb-3 ${statusColor(hasOpenAiKey)}`}>{openAiStatus}</p>
              <div className="flex gap-2 mb-3">
                <input
                  type="password"
                  value={openAiKeyInput}
                  onChange={(e) => setOpenAiKeyInput(e.target.value)}
                  placeholder="sk-..."
                  autoComplete="off"
                  className={inputCls}
                />
                {hasOpenAiKey && (
                  <button
                    onClick={handleClearOpenAi}
                    className="border border-gray-600 text-gray-300 hover:text-white text-sm px-4 py-2.5 rounded-lg transition"
                  >
                    {t('settings.apiKey.clear')}
                  </button>
                )}
              </div>
              <label className="block text-xs text-gray-400 mb-1">{t('settings.openai.baseUrl')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  autoComplete="off"
                  className={inputCls}
                />
                <button
                  onClick={handleSaveOpenAi}
                  disabled={!openAiKeyInput.trim() && baseUrlInput === getOpenAiBaseUrl()}
                  className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg transition"
                >
                  {t('settings.apiKey.save')}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-3">{t('settings.openai.hint')}</p>
            </section>
          )}

          {/* Pollinations — free, no key */}
          {provider === 'pollinations' && (
            <section className={sectionCls}>
              <h3 className="text-white font-bold mb-1">{t('settings.pollinations')}</h3>
              <p className="text-xs font-mono mb-3 text-green-400">{t('settings.pollinations.active')}</p>
              <p className="text-xs text-gray-500">{t('settings.pollinations.hint')}</p>
            </section>
          )}

          {/* Voice engine */}
          <section className={sectionCls}>
            <h3 className="text-white font-bold mb-3">{t('settings.voice')}</h3>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <button onClick={() => handleVoiceEngine('provider')} className={pillCls(voiceEngine === 'provider')}>
                {t('settings.voice.provider')}
              </button>
              <button onClick={() => handleVoiceEngine('elevenlabs')} className={pillCls(voiceEngine === 'elevenlabs')}>
                ElevenLabs
              </button>
            </div>
            {voiceEngine === 'elevenlabs' && (
              <div className="mt-4">
                <p className={`text-xs font-mono mb-2 ${statusColor(hasElevenKey)}`}>
                  {hasElevenKey ? t('settings.apiKey.set') : t('settings.apiKey.none')}
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={elevenKeyInput}
                    onChange={(e) => setElevenKeyInput(e.target.value)}
                    placeholder="xi-..."
                    autoComplete="off"
                    className={inputCls}
                  />
                  <button
                    onClick={handleSaveEleven}
                    disabled={!elevenKeyInput.trim()}
                    className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg transition"
                  >
                    {t('settings.apiKey.save')}
                  </button>
                  {hasElevenKey && (
                    <button
                      onClick={handleClearEleven}
                      className="border border-gray-600 text-gray-300 hover:text-white text-sm px-4 py-2.5 rounded-lg transition"
                    >
                      {t('settings.apiKey.clear')}
                    </button>
                  )}
                </div>
              </div>
            )}
            <p className="text-xs text-gray-500 mt-3">{t('settings.voice.hint')}</p>
          </section>

          {/* Aspect ratio */}
          <section className={sectionCls}>
            <h3 className="text-white font-bold mb-3">{t('settings.aspect')}</h3>
            <div className="grid grid-cols-3 gap-3 max-w-sm">
              {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((r) => (
                <button key={r} onClick={() => handleAspect(r)} className={`${pillCls(aspect === r)} font-mono`}>
                  {r}
                </button>
              ))}
            </div>
          </section>

          {/* Connections — publish out */}
          <ConnectionsSection onSaved={flash} />

          {/* Language */}
          <section className={sectionCls}>
            <h3 className="text-white font-bold mb-3">{t('settings.language')}</h3>
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <button onClick={() => setLang('en')} className={pillCls(lang === 'en')}>
                English
              </button>
              <button onClick={() => setLang('ar')} className={pillCls(lang === 'ar')}>
                العربية
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Settings;
