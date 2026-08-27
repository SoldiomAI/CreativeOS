import type {
  StyleDossier, InfluencerPlatform, PublicProfileFetchResult,
} from '../influencers/types';
import { getActiveTenantId } from '../influencers/tenantStorage';
import { saveDossier } from '../influencers/dossiers';
import { attachDossierToInfluencer } from '../influencers/registry';
import { generateWithCopilot } from './copilotClient';

const DOSSIER_SCHEMA = `{
  "postingCadence": "string",
  "captionStructure": "string",
  "hooks": ["string"],
  "hashtags": ["string"],
  "ctaPatterns": ["string"],
  "topics": ["string"],
  "visualPatterns": "string",
  "formatMix": "string",
  "citedSources": ["string"]
}`;

export const detectPlatformFromUrl = (url: string): InfluencerPlatform | null => {
  const u = url.toLowerCase();
  if (u.includes('instagram.com')) return 'instagram';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('twitter.com') || u.includes('x.com')) return 'x';
  if (u.includes('tiktok.com')) return 'tiktok';
  return null;
};

export const fetchPublicProfile = async (profileUrl: string): Promise<PublicProfileFetchResult> => {
  try {
    const res = await fetch(`${getBridgeUrl()}/fetch-public-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: profileUrl }),
      signal: AbortSignal.timeout(30_000),
    });
    return (await res.json()) as PublicProfileFetchResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Bridge unreachable for public profile fetch',
    };
  }
};

const getBridgeUrl = (): string => {
  try {
    const stored = localStorage.getItem('creativeos.copilotBridgeUrl');
    if (stored?.trim()) return stored.trim().replace(/\/+$/, '');
  } catch { /* default */ }
  return 'http://127.0.0.1:4789';
};

const parseJson = (text: string): Record<string, unknown> | null => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
};

/** Build style dossier from PUBLIC metadata only via Copilot CLI */
export const studyPublicProfile = async (
  influencerId: string,
  profileUrl: string
): Promise<{ dossier?: StyleDossier; error?: string }> => {
  const platform = detectPlatformFromUrl(profileUrl);
  if (!platform) {
    return { error: 'Unsupported URL — use public Instagram, YouTube, or X profile links only.' };
  }

  const fetchResult = await fetchPublicProfile(profileUrl);

  if (!fetchResult.ok) {
    const dossier = saveDossier({
      id: crypto.randomUUID?.() ?? `dos-${Date.now()}`,
      tenantId: getActiveTenantId(),
      influencerId,
      sourceUrl: profileUrl,
      platform,
      studyType: 'public content pattern study',
      status: fetchResult.isPublic === false ? 'private' : 'unavailable',
      error: fetchResult.error ?? 'Could not fetch public profile. Private profiles and login-walled content are not supported.',
      hooks: [],
      hashtags: [],
      ctaPatterns: [],
      topics: [],
      citedSources: [],
      publicSamples: [],
      synthesizedBy: 'copilot',
      synthesizedAt: new Date().toISOString(),
    });
    return {
      error: dossier.error,
      dossier,
    };
  }

  const publicContext = JSON.stringify({
    platform: fetchResult.platform,
    handle: fetchResult.handle,
    bio: fetchResult.bio,
    postingFrequency: fetchResult.postingFrequency,
    publicPosts: fetchResult.publicPosts ?? [],
  }, null, 2);

  const systemPrompt = `You are a public content pattern analyst for CreativeOS.
RULES (mandatory):
- Analyze ONLY the public metadata provided below.
- Do NOT infer private information, home addresses, phone numbers, family, or login-walled content.
- Output patterns: posting cadence, caption structure, hooks, hashtags, CTAs, topics, visual/design patterns.
- Label your analysis as "public content pattern study" patterns only.
- Respond with valid JSON only.`;

  const userPrompt = `Analyze this PUBLIC profile metadata and extract content style patterns.

Profile URL: ${profileUrl}
Public metadata:
${publicContext}

Return JSON schema:
${DOSSIER_SCHEMA}`;

  const resp = await generateWithCopilot({ systemPrompt, userPrompt, jsonSchema: DOSSIER_SCHEMA });

  const parsed = (resp.json as Record<string, unknown> | undefined)
    ?? (resp.text ? parseJson(resp.text) : null);

  const publicSamples = (fetchResult.publicPosts ?? [])
    .map((p) => p.caption)
    .filter(Boolean) as string[];

  const dossier: StyleDossier = {
    id: crypto.randomUUID?.() ?? `dos-${Date.now()}`,
    tenantId: getActiveTenantId(),
    influencerId,
    sourceUrl: profileUrl,
    platform,
    studyType: 'public content pattern study',
    status: parsed ? 'complete' : 'failed',
    error: parsed ? undefined : (resp.error ?? 'Copilot could not synthesize dossier'),
    postingCadence: String(parsed?.postingCadence ?? fetchResult.postingFrequency ?? ''),
    captionStructure: String(parsed?.captionStructure ?? ''),
    hooks: Array.isArray(parsed?.hooks) ? parsed.hooks.map(String) : [],
    hashtags: Array.isArray(parsed?.hashtags) ? parsed.hashtags.map(String) : [],
    ctaPatterns: Array.isArray(parsed?.ctaPatterns) ? parsed.ctaPatterns.map(String) : [],
    topics: Array.isArray(parsed?.topics) ? parsed.topics.map(String) : [],
    visualPatterns: String(parsed?.visualPatterns ?? ''),
    formatMix: String(parsed?.formatMix ?? ''),
    citedSources: Array.isArray(parsed?.citedSources) ? parsed.citedSources.map(String) : [],
    publicSamples,
    synthesizedBy: resp.source === 'copilot' && parsed ? 'copilot' : 'fallback',
    synthesizedAt: new Date().toISOString(),
  };

  saveDossier(dossier);
  if (dossier.status === 'complete') {
    attachDossierToInfluencer(influencerId, dossier.id);
  }

  return dossier.status === 'complete'
    ? { dossier }
    : { dossier, error: dossier.error };
};

export const dossierPromptBlock = (dossier: StyleDossier): string => `
STYLE DOSSIER (public content pattern study — apply these patterns):
Source: ${dossier.sourceUrl} (${dossier.platform})
Cadence: ${dossier.postingCadence}
Caption structure: ${dossier.captionStructure}
Hooks: ${dossier.hooks.join(' | ')}
Hashtags: ${dossier.hashtags.join(' ')}
CTA patterns: ${dossier.ctaPatterns.join(' | ')}
Topics: ${dossier.topics.join(' | ')}
Visual/design: ${dossier.visualPatterns}
Format mix: ${dossier.formatMix}
Cited public sources: ${dossier.citedSources.join(' | ')}
`;
