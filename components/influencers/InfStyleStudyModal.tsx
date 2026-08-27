import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { StyleDossier } from '../../services/influencers/types';
import { studyPublicProfile } from '../../services/production/styleStudy';
import Spinner from '../Spinner';

interface InfStyleStudyModalProps {
  influencerId: string;
  onClose: () => void;
  onApplied: (dossier: StyleDossier) => void;
}

const InfStyleStudyModal: React.FC<InfStyleStudyModalProps> = ({
  influencerId, onClose, onApplied,
}) => {
  const { t } = useI18n();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dossier, setDossier] = useState<StyleDossier | null>(null);

  const runStudy = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    setDossier(null);
    const result = await studyPublicProfile(influencerId, url.trim());
    setLoading(false);
    if (result.dossier) setDossier(result.dossier);
    if (result.error && result.dossier?.status !== 'complete') {
      setError(result.error);
    }
    if (result.dossier?.status === 'complete') {
      onApplied(result.dossier);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="p-5 border-b border-gray-800 flex justify-between items-start">
          <div>
            <h2 className="text-white font-bold text-lg">{t('study.title')}</h2>
            <p className="text-gray-500 text-xs mt-1">{t('study.subtitle')}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white">✕</button>
        </div>

        <div className="p-5 space-y-4">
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
            {loading ? t('study.running') : t('study.run')}
          </button>

          {error && (
            <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-3 text-red-300 text-xs">
              {error}
            </div>
          )}

          {dossier && (
            <div className="bg-gray-950/80 border border-orange-900/30 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-orange-400 text-xs font-mono uppercase">{dossier.studyType}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  dossier.status === 'complete' ? 'bg-emerald-900/40 text-emerald-400' : 'bg-red-900/40 text-red-400'
                }`}>{dossier.status}</span>
              </div>
              {dossier.status === 'complete' && (
                <>
                  <p className="text-gray-400 text-xs"><span className="text-gray-500">{t('study.cadence')}:</span> {dossier.postingCadence}</p>
                  <p className="text-gray-400 text-xs"><span className="text-gray-500">{t('study.hooks')}:</span> {dossier.hooks.join(' · ')}</p>
                  <p className="text-gray-400 text-xs"><span className="text-gray-500">{t('study.topics')}:</span> {dossier.topics.join(' · ')}</p>
                  <p className="text-gray-400 text-xs"><span className="text-gray-500">{t('study.visual')}:</span> {dossier.visualPatterns}</p>
                  <button
                    onClick={() => { onApplied(dossier); onClose(); }}
                    className="w-full mt-2 py-2 rounded-full border border-orange-700 text-orange-400 text-xs hover:bg-orange-900/20"
                  >
                    {t('study.apply')}
                  </button>
                </>
              )}
            </div>
          )}

          <p className="text-gray-600 text-[10px] leading-relaxed">{t('study.disclaimer')}</p>
        </div>
      </div>
    </div>
  );
};

export default InfStyleStudyModal;
