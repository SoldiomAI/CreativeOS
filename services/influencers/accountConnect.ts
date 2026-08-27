/**
 * Official connector availability — no password scraping, no login bypass.
 * Secrets live in bridge env or tenant localStorage (user-provided keys only).
 */

import { getBridgeUrl } from '../production/copilotClient';
import { ensureTenantContext, readTenantJson, writeTenantJson } from './tenantStorage';

export interface ConnectorAvailability {
  youtube: boolean;
  instagram: boolean;
  blotato: boolean;
  youtubeHint: string;
  instagramHint: string;
  blotatoHint: string;
}

const LS_CONNECTOR_KEYS = 'connectorKeys';

export interface StoredConnectorKeys {
  blotatoApiKey?: string;
  youtubeClientId?: string;
  instagramAppId?: string;
}

export const getStoredConnectorKeys = (): StoredConnectorKeys => {
  ensureTenantContext();
  return readTenantJson<StoredConnectorKeys>(LS_CONNECTOR_KEYS, {});
};

export const saveStoredConnectorKeys = (keys: StoredConnectorKeys): void => {
  ensureTenantContext();
  writeTenantJson(LS_CONNECTOR_KEYS, keys);
};

/** Bridge reads server env; browser reads VITE_* + tenant localStorage */
export const fetchConnectorAvailability = async (): Promise<ConnectorAvailability> => {
  const stored = getStoredConnectorKeys();
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
  const viteYoutube = env.VITE_YOUTUBE_CLIENT_ID;
  const viteBlotato = env.VITE_BLOTATO_API_KEY;
  const viteIg = env.VITE_INSTAGRAM_APP_ID;

  let bridge: Partial<ConnectorAvailability> = {};
  try {
    const res = await fetch(`${getBridgeUrl()}/config/connectors`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) bridge = (await res.json()) as Partial<ConnectorAvailability>;
  } catch { /* bridge offline */ }

  const youtube = !!(bridge.youtube || viteYoutube || stored.youtubeClientId);
  const blotato = !!(bridge.blotato || viteBlotato || stored.blotatoApiKey);
  const instagram = !!(bridge.instagram || viteIg || stored.instagramAppId || blotato);

  return {
    youtube,
    instagram,
    blotato,
    youtubeHint: youtube
      ? 'YouTube Data API / Google OAuth configured — live upload available after connect.'
      : 'Set YOUTUBE_CLIENT_ID + YOUTUBE_CLIENT_SECRET in bridge .env or VITE_YOUTUBE_CLIENT_ID. Export-only until then.',
    instagramHint: instagram
      ? 'Meta Graph / Blotato configured — live schedule available after connect.'
      : 'Set BLOTATO_API_KEY or INSTAGRAM_APP_ID. Export-only until then (no password scraping).',
    blotatoHint: blotato
      ? 'Blotato API key detected.'
      : 'Blotato stub only — set BLOTATO_API_KEY for live multi-platform schedule.',
  };
};

export type ConnectResult = {
  status: 'connected' | 'export-only';
  message: string;
};

/** Official connect — marks connected only when a real connector token exists */
export const tryConnectAccount = async (
  destination: 'instagram' | 'youtube' | 'tiktok' | 'threads' | 'x'
): Promise<ConnectResult> => {
  const avail = await fetchConnectorAvailability();

  if (destination === 'youtube') {
    if (avail.youtube) {
      return { status: 'connected', message: avail.youtubeHint };
    }
    return { status: 'export-only', message: avail.youtubeHint };
  }

  if (destination === 'instagram') {
    if (avail.instagram || avail.blotato) {
      return {
        status: avail.blotato ? 'connected' : 'export-only',
        message: avail.blotato ? avail.blotatoHint : avail.instagramHint,
      };
    }
    return { status: 'export-only', message: avail.instagramHint };
  }

  return {
    status: 'export-only',
    message: 'Export-only for this platform until an official API connector is configured.',
  };
};
