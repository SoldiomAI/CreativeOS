// Universal webhook connector — POSTs a self-describing JSON payload to any
// user-provided endpoint (Zapier Catch Hook, Make.com webhook, n8n, custom).
// Binary assets ride along as base64 (capped) so a Zap/scenario can route the
// actual file to Buffer, Drive, socials, etc.

import { AssetRecord } from '../library';
import { WebhookTarget } from '../config';
import { ConnectorResult, PublishDraft } from './types';

/** Zapier hooks reject >10MB requests; leave headroom for the JSON envelope. */
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

export interface WebhookPayload {
  source: 'creativeos';
  version: 1;
  sentAt: string;
  draft: {
    text: string;
    hashtags: string[];
    platforms: string[];
    scheduledAt: string | null;
  };
  asset?: {
    id: string;
    type: string;
    mime: string;
    prompt: string;
    model: string;
    createdAt: number;
    sizeBytes: number;
    /** True when the binary exceeded MAX_MEDIA_BYTES and was omitted. */
    truncated: boolean;
    dataText?: string;
    dataBase64?: string;
  };
}

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export const buildPayload = async (
  draft: PublishDraft,
  asset?: AssetRecord | null
): Promise<WebhookPayload> => {
  const payload: WebhookPayload = {
    source: 'creativeos',
    version: 1,
    sentAt: new Date().toISOString(),
    draft: {
      text: draft.text,
      hashtags: draft.hashtags,
      platforms: draft.platforms,
      scheduledAt: draft.scheduledAt ?? null,
    },
  };
  if (asset) {
    const isText = typeof asset.data === 'string';
    const sizeBytes = isText
      ? new Blob([asset.data as string]).size
      : (asset.data as Blob).size;
    payload.asset = {
      id: asset.id,
      type: asset.type,
      mime: asset.mime,
      prompt: asset.prompt,
      model: asset.model,
      createdAt: asset.createdAt,
      sizeBytes,
      truncated: false,
    };
    if (isText) {
      payload.asset.dataText = asset.data as string;
    } else if (sizeBytes <= MAX_MEDIA_BYTES) {
      payload.asset.dataBase64 = await blobToBase64(asset.data as Blob);
    } else {
      payload.asset.truncated = true;
    }
  }
  return payload;
};

/**
 * Sends the payload. First attempt is a readable CORS JSON POST (Zapier and
 * Make answer with CORS headers). If the endpoint blocks CORS (common for
 * self-hosted n8n), retry as an opaque no-cors text/plain POST — the request
 * is delivered but the response is unreadable, reported as `unconfirmed`.
 */
export const send = async (
  target: WebhookTarget,
  payload: WebhookPayload
): Promise<ConnectorResult> => {
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(target.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.text()).slice(0, 200);
      } catch { /* unreadable body */ }
      return { ok: false, message: `HTTP ${res.status}${detail ? `: ${detail}` : ''}` };
    }
    return { ok: true, message: `Delivered to "${target.name}".` };
  } catch {
    try {
      await fetch(target.url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body,
      });
      return {
        ok: true,
        unconfirmed: true,
        message: `Sent to "${target.name}" (endpoint blocks browser verification — check it received the data).`,
      };
    } catch (err) {
      return { ok: false, message: `Network error: ${(err as Error)?.message ?? String(err)}` };
    }
  }
};

/** Small sample payload so users can wire up their Zap/scenario mapping. */
export const sendTest = (target: WebhookTarget): Promise<ConnectorResult> =>
  send(target, {
    source: 'creativeos',
    version: 1,
    sentAt: new Date().toISOString(),
    draft: {
      text: 'Hello from CreativeOS 👋 This is a test post.',
      hashtags: ['creativeos', 'test'],
      platforms: ['instagram'],
      scheduledAt: null,
    },
  });
