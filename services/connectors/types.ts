// Shared types for outbound "Connections" (publishing) — the counterpart of
// services/providers (inbound generation). All connectors are BYOK and run
// entirely client-side.

export type { WebhookTarget } from '../config';

/** Networks Metricool can schedule to (ids match Metricool's `network` field). */
export const NETWORKS = [
  'instagram',
  'tiktok',
  'youtube',
  'twitter',
  'facebook',
  'linkedin',
  'pinterest',
  'threads',
] as const;
export type SocialNetwork = (typeof NETWORKS)[number];

export interface PublishMedia {
  blob: Blob;
  mime: string;
  name: string;
}

/** Normalized "thing to publish" built from a Library asset or a Studio campaign. */
export interface PublishDraft {
  /** Final post text (caption; hashtags may already be appended). */
  text: string;
  hashtags: string[];
  platforms: SocialNetwork[];
  /** ISO local datetime (no timezone suffix) or null for "now-ish". */
  scheduledAt?: string | null;
  media?: PublishMedia | null;
  sourceAssetId?: string;
}

export interface ConnectorResult {
  ok: boolean;
  /** Human-readable outcome. On failure includes verbatim server detail. */
  message: string;
  /** True when the request was dispatched but the response is unreadable (opaque CORS). */
  unconfirmed?: boolean;
}

export interface MetricoolBrand {
  id: string;
  label: string;
}
