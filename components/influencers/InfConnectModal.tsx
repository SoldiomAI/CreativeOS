import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import type { SocialAccount, ConnectionStatus } from '../../services/influencers/types';
import {
  fetchConnectorAvailability,
  tryConnectAccount,
  getStoredConnectorKeys,
  saveStoredConnectorKeys,
  type ConnectorAvailability,
} from '../../services/influencers/accountConnect';

interface InfConnectModalProps {
  account: SocialAccount;
  onClose: () => void;
  onConnected: (status: ConnectionStatus) => void;
}

const InfConnectModal: React.FC<InfConnectModalProps> = ({ account, onClose, onConnected }) => {
  const { t } = useI18n();
  const [avail, setAvail] = useState<ConnectorAvailability | null>(null);
  const [keys, setKeys] = useState(getStoredConnectorKeys());
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchConnectorAvailability().then(setAvail);
  }, []);

  const connect = async () => {
    saveStoredConnectorKeys(keys);
    const result = await tryConnectAccount(account.destination);
    setMessage(result.message);
    onConnected(result.status);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-5 space-y-4">
        <div className="flex justify-between">
          <h3 className="text-white font-bold">{t('acct.connectTitle')} — @{account.handle}</h3>
          <button type="button" onClick={onClose} className="text-gray-500">✕</button>
        </div>

        <p className="text-gray-400 text-xs">{t('acct.officialOnly')}</p>

        {avail && (
          <ul className="text-xs space-y-1 text-gray-500">
            <li>YouTube: {avail.youtube ? '✓' : '—'} {avail.youtubeHint}</li>
            <li>Instagram: {avail.instagram ? '✓' : '—'} {avail.instagramHint}</li>
            <li>Blotato: {avail.blotato ? '✓' : '—'} {avail.blotatoHint}</li>
          </ul>
        )}

        <div className="space-y-2 border-t border-gray-800 pt-3">
          <p className="text-gray-500 text-[10px]">{t('acct.localKeys')}</p>
          <input
            className="w-full bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-white text-xs"
            placeholder="BLOTATO_API_KEY (optional, stored locally)"
            value={keys.blotatoApiKey ?? ''}
            dir="ltr"
            onChange={(e) => setKeys({ ...keys, blotatoApiKey: e.target.value })}
          />
          <input
            className="w-full bg-gray-950 border border-gray-700 rounded-lg px-3 py-2 text-white text-xs"
            placeholder="VITE_YOUTUBE_CLIENT_ID (optional)"
            value={keys.youtubeClientId ?? ''}
            dir="ltr"
            onChange={(e) => setKeys({ ...keys, youtubeClientId: e.target.value })}
          />
        </div>

        {message && <p className="text-amber-400 text-xs">{message}</p>}

        <button
          type="button"
          onClick={connect}
          className="w-full py-2.5 rounded-full bg-orange-600 text-white font-bold text-sm"
        >
          {t('acct.linkAccount')}
        </button>
        <p className="text-gray-600 text-[10px]">{t('acct.exportFallback')}</p>
      </div>
    </div>
  );
};

export default InfConnectModal;
