// Metricool connector — schedules posts into the user's Metricool planner.
// BYOK: userToken (X-Mc-Auth) + userId + blogId, stored in localStorage only.
//
// Metricool's API (app.metricool.com/api) is available on their Advanced plan
// and does not send CORS headers, so browser calls usually need the relay
// (see relay/README.md). Strategy: try direct, fall back to the relay.
// All endpoint knowledge is centralized here so upstream changes are a
// one-file fix; errors surface the raw HTTP detail verbatim.

import {
  getMetricoolToken,
  getMetricoolUserId,
  getMetricoolBlogId,
  getRelayUrl,
} from '../config';
import { ConnectorResult, MetricoolBrand, PublishDraft } from './types';

const MC_API = 'https://app.metricool.com/api';

class RelayMissingError extends Error {
  constructor() {
    super('relay-missing');
  }
}

/** Direct call first; on network/CORS failure retry through the user's relay. */
const mcFetch = async (path: string, init: RequestInit): Promise<Response> => {
  try {
    return await fetch(`${MC_API}${path}`, init);
  } catch {
    const relay = getRelayUrl();
    if (!relay) throw new RelayMissingError();
    return fetch(`${relay}/api${path}`, init);
  }
};

const headers = (): Record<string, string> => ({
  'X-Mc-Auth': getMetricoolToken(),
  'Content-Type': 'application/json',
});

const errorDetail = async (res: Response): Promise<string> => {
  let body = '';
  try {
    body = (await res.text()).slice(0, 200);
  } catch { /* unreadable body */ }
  const hint =
    res.status === 401 || res.status === 403
      ? ' — check your Metricool token/userId (API access requires the Advanced plan).'
      : '';
  return `HTTP ${res.status}${body ? `: ${body}` : ''}${hint}`;
};

const failure = (err: unknown): ConnectorResult => {
  if (err instanceof RelayMissingError) {
    return {
      ok: false,
      message:
        'Metricool blocked the direct browser call (CORS). Add a relay URL in Settings → Connections (free Cloudflare Worker, see relay/README.md in the repo).',
    };
  }
  return { ok: false, message: `Network error: ${(err as Error)?.message ?? String(err)}` };
};

/** Lists the account's brands; used by Settings "Check connection". */
export const checkConnection = async (): Promise<
  ConnectorResult & { brands?: MetricoolBrand[] }
> => {
  const userId = getMetricoolUserId();
  if (!getMetricoolToken() || !userId) {
    return { ok: false, message: 'Enter your Metricool token and user ID first.' };
  }
  try {
    const res = await mcFetch(`/admin/simpleProfiles?userId=${encodeURIComponent(userId)}`, {
      method: 'GET',
      headers: headers(),
    });
    if (!res.ok) return { ok: false, message: await errorDetail(res) };
    const data = await res.json();
    const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
    const brands: MetricoolBrand[] = list.map((b: Record<string, unknown>) => ({
      id: String(b.blogId ?? b.id ?? ''),
      label: String(b.label ?? b.title ?? b.url ?? b.blogId ?? b.id ?? 'brand'),
    })).filter((b: MetricoolBrand) => b.id);
    if (brands.length === 0) {
      return { ok: false, message: 'Connected, but no brands found on this account.' };
    }
    return { ok: true, message: `Connected — ${brands.length} brand(s) found.`, brands };
  } catch (err) {
    return failure(err);
  }
};

/** Formats a Date as Metricool's local dateTime (no timezone suffix). */
const toMcDateTime = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
};

/**
 * Creates a post in the Metricool planner. `asDraft` (default) saves it as a
 * draft the user finalizes in Metricool; otherwise it is scheduled to
 * auto-publish at the given time. Media (v1) is not uploaded — attach it in
 * Metricool's planner; the UI states this honestly.
 */
export const schedulePost = async (
  draft: PublishDraft,
  asDraft: boolean
): Promise<ConnectorResult> => {
  const userId = getMetricoolUserId();
  const blogId = getMetricoolBlogId();
  if (!getMetricoolToken() || !userId || !blogId) {
    return { ok: false, message: 'Metricool is not fully configured (token, user ID, brand).' };
  }
  if (!draft.text.trim()) return { ok: false, message: 'Nothing to post — the text is empty.' };
  if (draft.platforms.length === 0) {
    return { ok: false, message: 'Pick at least one platform.' };
  }

  const when = draft.scheduledAt ? new Date(draft.scheduledAt) : new Date(Date.now() + 60 * 60 * 1000);
  const body = {
    text: draft.text,
    publicationDate: {
      dateTime: toMcDateTime(when),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    providers: draft.platforms.map((network) => ({ network })),
    draft: asDraft,
    autoPublish: !asDraft,
    shortener: false,
    media: [] as string[],
  };

  try {
    const res = await mcFetch(
      `/v2/scheduler/posts?userId=${encodeURIComponent(userId)}&blogId=${encodeURIComponent(blogId)}`,
      { method: 'POST', headers: headers(), body: JSON.stringify(body) }
    );
    if (!res.ok) return { ok: false, message: await errorDetail(res) };
    return {
      ok: true,
      message: asDraft
        ? 'Saved to your Metricool planner as a draft.'
        : `Scheduled on Metricool for ${toMcDateTime(when).replace('T', ' ')}.`,
    };
  } catch (err) {
    return failure(err);
  }
};
