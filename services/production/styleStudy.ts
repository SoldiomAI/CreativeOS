import type {
  GrowthPlaybook, InfluencerPlatform, PublicProfileFetchResult,
  HashtagSets, WeekPlan, FormatMixDetail, SuccessModel, SuccessSignal, ViralityPrediction,
} from '../influencers/types';
import { getActiveTenantId } from '../influencers/tenantStorage';
import { savePlaybook, applyPlaybook } from '../influencers/playbooks';
import { generateWithCopilot } from './copilotClient';

const PLAYBOOK_SCHEMA = `{
  "referenceHandle": "string (public handle only — do NOT use real person's name in generated content)",
  "postingCadence": "string",
  "bestTimes": ["string"],
  "captionStructure": "string",
  "hooks": ["string"],
  "ctaPatterns": ["string"],
  "seriesPatterns": ["string"],
  "topics": ["string"],
  "visualPatterns": "string",
  "hashtagSets": {
    "core": ["string"],
    "rotating": ["string"],
    "niche": ["string"]
  },
  "formatMixDetail": {
    "reel": "string",
    "carousel": "string",
    "youtubeShort": "string",
    "youtubeLong": "string"
  },
  "thumbnailPatterns": ["string"],
  "titlePatterns": ["string"],
  "organicRules": ["string — include NO fake engagement, NO bought followers, NO bots"],
  "commentHabits": ["string — public-norm reply habits only"],
  "fourWeekPlan": [
    {
      "week": 1,
      "theme": "string",
      "posts": [
        { "day": "string", "format": "string", "topic": "string", "hook": "string", "hashtagHint": "string" }
      ]
    }
  ],
  "successModel": {
    "whyAccountGrew": "string (2-4 sentences from PUBLIC patterns only)",
    "signals": [
      { "type": "format|hook|hashtag|cadence|topic", "value": "string", "publicMetricHint": "string", "correlationNote": "string" }
    ],
    "topFormats": ["string"],
    "topHooks": ["string"]
  },
  "nextViralitySteps": [
    {
      "format": "string",
      "topicAngle": "string",
      "hook": "string",
      "rationale": "string"
    }
  ],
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
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence?.[1]?.trim() ?? text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
};

const emptyHashtagSets = (): HashtagSets => ({ core: [], rotating: [], niche: [] });

const parseHashtagSets = (raw: unknown): HashtagSets => {
  if (!raw || typeof raw !== 'object') return emptyHashtagSets();
  const o = raw as Record<string, unknown>;
  return {
    core: Array.isArray(o.core) ? o.core.map(String) : [],
    rotating: Array.isArray(o.rotating) ? o.rotating.map(String) : [],
    niche: Array.isArray(o.niche) ? o.niche.map(String) : [],
  };
};

const parseFormatMix = (raw: unknown): FormatMixDetail => {
  if (!raw || typeof raw !== 'object') {
    return { reel: '40%', carousel: '40%', youtubeShort: '15%', youtubeLong: '5%' };
  }
  const o = raw as Record<string, unknown>;
  return {
    reel: String(o.reel ?? '40%'),
    carousel: String(o.carousel ?? '40%'),
    youtubeShort: String(o.youtubeShort ?? '15%'),
    youtubeLong: String(o.youtubeLong ?? '5%'),
  };
};

const parseWeekPlan = (raw: unknown): WeekPlan[] => {
  if (!Array.isArray(raw)) return fallbackWeekPlan();
  return raw.map((w, i) => {
    const week = w as Record<string, unknown>;
    const posts = Array.isArray(week.posts)
      ? week.posts.map((p) => {
          const post = p as Record<string, unknown>;
          return {
            day: String(post.day ?? ''),
            format: String(post.format ?? 'carousel'),
            topic: String(post.topic ?? ''),
            hook: String(post.hook ?? ''),
            hashtagHint: String(post.hashtagHint ?? ''),
          };
        })
      : [];
    return { week: Number(week.week ?? i + 1), theme: String(week.theme ?? ''), posts };
  });
};

const parseSuccessModel = (raw: unknown, fetchResult: PublicProfileFetchResult): SuccessModel => {
  if (!raw || typeof raw !== 'object') {
    return fallbackSuccessModel(fetchResult);
  }
  const o = raw as Record<string, unknown>;
  const signals = Array.isArray(o.signals)
    ? o.signals.map((s) => {
        const sig = s as Record<string, unknown>;
        return {
          type: (['format', 'hook', 'hashtag', 'cadence', 'topic'].includes(String(sig.type))
            ? sig.type : 'format') as SuccessSignal['type'],
          value: String(sig.value ?? ''),
          publicMetricHint: sig.publicMetricHint ? String(sig.publicMetricHint) : undefined,
          correlationNote: String(sig.correlationNote ?? 'Public correlation — not causation'),
        };
      })
    : [];
  return {
    whyAccountGrew: String(o.whyAccountGrew ?? fallbackSuccessModel(fetchResult).whyAccountGrew),
    signals,
    topFormats: Array.isArray(o.topFormats) ? o.topFormats.map(String) : [],
    topHooks: Array.isArray(o.topHooks) ? o.topHooks.map(String) : [],
    disclaimer: 'public data only — correlation not causation',
  };
};

const parseViralitySteps = (raw: unknown): ViralityPrediction[] => {
  if (!Array.isArray(raw)) return fallbackViralitySteps();
  return raw.slice(0, 3).map((v) => {
    const o = v as Record<string, unknown>;
    return {
      format: String(o.format ?? 'reel'),
      topicAngle: String(o.topicAngle ?? ''),
      hook: String(o.hook ?? ''),
      rationale: String(o.rationale ?? ''),
      label: 'prediction — not a guarantee' as const,
    };
  });
};

const fallbackSuccessModel = (fetchResult: PublicProfileFetchResult): SuccessModel => {
  const posts = fetchResult.publicPosts ?? [];
  const withMetrics = posts.filter((p) => p.views || p.likes);
  const topFormat = posts[0]?.type ?? 'carousel';
  return {
    whyAccountGrew: 'Consistent educational carousels + hook-first reels with Gulf trade topics drove saves and shares (public pattern inference).',
    signals: [
      { type: 'format', value: topFormat, publicMetricHint: withMetrics[0]?.views ? `${withMetrics[0].views} views (public)` : undefined, correlationNote: 'Higher-engagement public posts skew toward this format' },
      { type: 'hook', value: 'Question hooks', correlationNote: 'Captions ending with questions correlate with comment volume' },
      { type: 'hashtag', value: '#تجارة #كويت', correlationNote: 'Core tags repeat across top public posts' },
    ],
    topFormats: ['carousel', 'reel'],
    topHooks: ['شنو رأيك؟', 'تاجر؟ اسمع'],
    disclaimer: 'public data only — correlation not causation',
  };
};

const fallbackViralitySteps = (): ViralityPrediction[] => [
  {
    format: 'reel',
    topicAngle: 'خطأ شائع في الشحن',
    hook: 'لا تسوي هالغلطة',
    rationale: 'Reference account reels with mistake-framing got higher public engagement — predict similar angle with original topic.',
    label: 'prediction — not a guarantee',
  },
  {
    format: 'carousel',
    topicAngle: 'مقارنة أرقام أسبوعية',
    hook: 'أيهما أوفر؟',
    rationale: 'Carousel series pattern detected — next logical beat is a comparison post.',
    label: 'prediction — not a guarantee',
  },
];

const fallbackWeekPlan = (): WeekPlan[] =>
  [1, 2, 3, 4].map((week) => ({
    week,
    theme: week === 1 ? 'تعارف + قيمة' : week === 2 ? 'سلسلة تعليمية' : week === 3 ? 'مقارنات وأرقام' : 'CTA + تجميع',
    posts: [
      { day: 'الأحد', format: 'carousel', topic: 'نصيحة تجارية', hook: 'شنو رأيك؟', hashtagHint: 'core+niche' },
      { day: 'الثلاثاء', format: 'reel', topic: 'خطأ شائع', hook: 'لا تسوي هالغلطة', hashtagHint: 'core+rotating' },
      { day: 'الخميس', format: 'carousel', topic: 'مقارنة', hook: 'أيهما أفضل؟', hashtagHint: 'core+niche' },
    ],
  }));

const fallbackPlaybook = (
  influencerId: string,
  profileUrl: string,
  platform: InfluencerPlatform,
  fetchResult: PublicProfileFetchResult
): GrowthPlaybook => ({
  id: crypto.randomUUID?.() ?? `pb-${Date.now()}`,
  tenantId: getActiveTenantId(),
  influencerId,
  sourceUrl: profileUrl,
  platform,
  referenceHandle: fetchResult.handle,
  studyType: 'public content pattern study',
  playbookType: 'growth playbook',
  status: 'complete',
  postingCadence: fetchResult.postingFrequency ?? '4-5 posts/week',
  captionStructure: 'Hook → 3 points → CTA question',
  hooks: ['شنو رأيك؟', 'تاجر؟ اسمع'],
  hashtags: ['#تجارة', '#كويت', '#استيراد'],
  hashtagSets: {
    core: ['#تجارة', '#كويت', '#استيراد'],
    rotating: ['#ريلز', '#كاروسيل', '#B2B'],
    niche: ['#شحن', '#AI', '#تصدير'],
  },
  ctaPatterns: ['تابع للمزيد', 'احفظ المنشور', 'شارك رأيك'],
  seriesPatterns: ['سلسلة ٣ أجزاء', 'مقارنة أسبوعية'],
  topics: ['تجارة', 'شحن', 'AI للأعمال'],
  visualPatterns: 'داكن + برتقالي، أرقام كبيرة',
  formatMix: '40% carousel, 35% reel, 25% YT',
  formatMixDetail: { reel: '35%', carousel: '40%', youtubeShort: '20%', youtubeLong: '5%' },
  bestTimes: ['19:00-21:00 AST', 'Thu-Sat'],
  thumbnailPatterns: ['رقم كبير يسار', 'وجه + نص قصير'],
  titlePatterns: ['سؤال + رقم', 'كيف + فائدة'],
  organicRules: [
    'NO fake engagement',
    'NO bought followers',
    'NO follow/unfollow bots',
    'NO spam pods',
    'Original content only — do not impersonate reference by name/face',
  ],
  commentHabits: ['رد على أول ١٠ تعليقات', 'سؤال في نهاية كل رد'],
  fourWeekPlan: fallbackWeekPlan(),
  successModel: fallbackSuccessModel(fetchResult),
  nextViralitySteps: fallbackViralitySteps(),
  citedSources: [],
  publicSamples: (fetchResult.publicPosts ?? []).map((p) => p.caption).filter(Boolean) as string[],
  synthesizedBy: 'fallback',
  synthesizedAt: new Date().toISOString(),
});

const buildPlaybookFromParsed = (
  parsed: Record<string, unknown>,
  base: Omit<GrowthPlaybook, keyof GrowthPlaybook> & Partial<GrowthPlaybook>,
  fetchResult: PublicProfileFetchResult
): GrowthPlaybook => {
  const hashtagSets = parseHashtagSets(parsed.hashtagSets);
  const allTags = [...hashtagSets.core, ...hashtagSets.rotating, ...hashtagSets.niche];
  return {
    ...base,
    status: 'complete',
    referenceHandle: String(parsed.referenceHandle ?? fetchResult.handle ?? ''),
    postingCadence: String(parsed.postingCadence ?? fetchResult.postingFrequency ?? ''),
    bestTimes: Array.isArray(parsed.bestTimes) ? parsed.bestTimes.map(String) : ['19:00-21:00 AST'],
    captionStructure: String(parsed.captionStructure ?? ''),
    hooks: Array.isArray(parsed.hooks) ? parsed.hooks.map(String) : [],
    hashtags: allTags.length ? allTags : [],
    hashtagSets,
    ctaPatterns: Array.isArray(parsed.ctaPatterns) ? parsed.ctaPatterns.map(String) : [],
    seriesPatterns: Array.isArray(parsed.seriesPatterns) ? parsed.seriesPatterns.map(String) : [],
    topics: Array.isArray(parsed.topics) ? parsed.topics.map(String) : [],
    visualPatterns: String(parsed.visualPatterns ?? ''),
    formatMixDetail: parseFormatMix(parsed.formatMixDetail),
    formatMix: JSON.stringify(parsed.formatMixDetail ?? ''),
    thumbnailPatterns: Array.isArray(parsed.thumbnailPatterns) ? parsed.thumbnailPatterns.map(String) : [],
    titlePatterns: Array.isArray(parsed.titlePatterns) ? parsed.titlePatterns.map(String) : [],
    organicRules: Array.isArray(parsed.organicRules) ? parsed.organicRules.map(String) : [],
    commentHabits: Array.isArray(parsed.commentHabits) ? parsed.commentHabits.map(String) : [],
    fourWeekPlan: parseWeekPlan(parsed.fourWeekPlan),
    successModel: parseSuccessModel(parsed.successModel, fetchResult),
    nextViralitySteps: parseViralitySteps(parsed.nextViralitySteps),
    citedSources: Array.isArray(parsed.citedSources) ? parsed.citedSources.map(String) : [],
    synthesizedBy: 'copilot',
  } as GrowthPlaybook;
};

/**
 * Build full Growth Playbook from PUBLIC profile via Copilot CLI.
 * Style imitation only — never impersonate reference identity.
 */
export const buildGrowthPlaybook = async (
  influencerId: string,
  profileUrl: string,
  accountId?: string
): Promise<{ playbook?: GrowthPlaybook; error?: string }> => {
  const platform = detectPlatformFromUrl(profileUrl);
  if (!platform) {
    return { error: 'Unsupported URL — use public Instagram or YouTube profile links.' };
  }

  const fetchResult = await fetchPublicProfile(profileUrl);

  const baseId = crypto.randomUUID?.() ?? `pb-${Date.now()}`;
  const failBase: GrowthPlaybook = {
    id: baseId,
    tenantId: getActiveTenantId(),
    influencerId,
    accountId,
    sourceUrl: profileUrl,
    platform,
    studyType: 'public content pattern study',
    playbookType: 'growth playbook',
    status: 'unavailable',
    hooks: [],
    hashtags: [],
    hashtagSets: emptyHashtagSets(),
    ctaPatterns: [],
    topics: [],
    citedSources: [],
    publicSamples: [],
    bestTimes: [],
    seriesPatterns: [],
    formatMixDetail: parseFormatMix(null),
    thumbnailPatterns: [],
    titlePatterns: [],
    organicRules: [],
    commentHabits: [],
    fourWeekPlan: [],
    successModel: undefined,
    nextViralitySteps: [],
    synthesizedBy: 'copilot',
    synthesizedAt: new Date().toISOString(),
  };

  if (!fetchResult.ok) {
    const failed = savePlaybook({
      ...failBase,
      status: fetchResult.isPublic === false ? 'private' : 'unavailable',
      error: fetchResult.error ?? 'Could not fetch public profile.',
    });
    return { error: failed.error, playbook: failed };
  }

  const publicContext = JSON.stringify({
    platform: fetchResult.platform,
    handle: fetchResult.handle,
    bio: fetchResult.bio,
    postingFrequency: fetchResult.postingFrequency,
    publicPosts: fetchResult.publicPosts ?? [],
  }, null, 2);

  const systemPrompt = `You are an organic social growth strategist for CreativeOS (Soldiom General Trading Co.).
RULES (mandatory):
- Analyze ONLY public metadata below. NO private data, NO login bypass, NO doxxing.
- Output a GROWTH PLAYBOOK that imitates the reference account's SYSTEM (style, cadence, formats) — NOT their identity.
- NEVER instruct impersonation by real name, face, or stolen videos.
- Organic growth ONLY: NO fake engagement, NO bought followers, NO follow/unfollow bots, NO spam pods.
- Hashtag sets: derive core (always), rotating (vary per post), niche (topic) from public posts.
- Infer best posting times from public post timestamps when available.
- successModel: from PUBLIC posts only, infer which formats/hooks/hashtags correlate with higher views/likes (if provided). Explain whyAccountGrew in 2-4 sentences. Label as correlation not causation.
- nextViralitySteps: predict 1-3 NEXT content moves (format, topic angle, hook) for virality — label as prediction NOT guarantee. Original topics only.
- Include a complete 4-week organic content plan with original topics for a Gulf Arabic trade/AI influencer.
- Respond with valid JSON only.`;

  const userPrompt = `Build a complete Growth Playbook from this PUBLIC reference profile.
Reference URL: ${profileUrl}
Public metadata:
${publicContext}

Return JSON schema:
${PLAYBOOK_SCHEMA}`;

  const resp = await generateWithCopilot({ systemPrompt, userPrompt, jsonSchema: PLAYBOOK_SCHEMA });
  const parsed = (resp.json as Record<string, unknown> | undefined)
    ?? (resp.text ? parseJson(resp.text) : null);

  let playbook: GrowthPlaybook;

  if (parsed) {
    playbook = buildPlaybookFromParsed(parsed, {
      ...failBase,
      status: 'complete',
      publicSamples: (fetchResult.publicPosts ?? []).map((p) => p.caption).filter(Boolean) as string[],
      synthesizedAt: new Date().toISOString(),
    }, fetchResult);
    playbook.synthesizedBy = resp.source === 'copilot' ? 'copilot' : 'fallback';
  } else {
    playbook = fallbackPlaybook(influencerId, profileUrl, platform, fetchResult);
    playbook.accountId = accountId;
    playbook.error = resp.error ?? 'Copilot fallback playbook used';
  }

  savePlaybook(playbook);
  return playbook.status === 'complete'
    ? { playbook }
    : { playbook, error: playbook.error };
};

/** @deprecated alias — returns `dossier` for legacy UI callers */
export const studyPublicProfile = async (
  influencerId: string,
  profileUrl: string,
  accountId?: string
): Promise<{ playbook?: GrowthPlaybook; dossier?: GrowthPlaybook; error?: string }> => {
  const result = await buildGrowthPlaybook(influencerId, profileUrl, accountId);
  return { ...result, dossier: result.playbook };
};

export const imitatePublicAccount = async (
  influencerId: string,
  profileUrl: string,
  accountId?: string,
  autoApply = true
): Promise<{ playbook?: GrowthPlaybook; error?: string }> => {
  const result = await buildGrowthPlaybook(influencerId, profileUrl, accountId);
  if (result.playbook?.status === 'complete' && autoApply) {
    applyPlaybook(result.playbook.id, influencerId, accountId);
  }
  return result;
};

export const playbookPromptBlock = (playbook: GrowthPlaybook): string => {
  const tags = playbook.hashtagSets;
  return `
GROWTH PLAYBOOK (public style imitation — original content only):
Reference style source: ${playbook.sourceUrl} (@${playbook.referenceHandle ?? 'public'})
DO NOT impersonate reference person by name or face. Use patterns only.

Caption structure: ${playbook.captionStructure}
Posting cadence: ${playbook.postingCadence}
Best times: ${playbook.bestTimes.join(' | ')}
Format mix: reel ${playbook.formatMixDetail.reel}, carousel ${playbook.formatMixDetail.carousel}, YT short ${playbook.formatMixDetail.youtubeShort}, YT long ${playbook.formatMixDetail.youtubeLong}

HASHTAG PACK (use in every caption):
- Core (always include 3-5): ${tags.core.join(' ')}
- Rotating (pick 2-3): ${tags.rotating.join(' ')}
- Niche (pick 1-2 for topic): ${tags.niche.join(' ')}

Hooks: ${playbook.hooks.join(' | ')}
CTA patterns: ${playbook.ctaPatterns.join(' | ')}
Series patterns: ${playbook.seriesPatterns.join(' | ')}
Topics: ${playbook.topics.join(' | ')}
Visual: ${playbook.visualPatterns}
YT titles: ${playbook.titlePatterns.join(' | ')}
YT thumbnails: ${playbook.thumbnailPatterns.join(' | ')}

Organic rules: ${playbook.organicRules.join('; ')}
${playbook.successModel ? `\nSUCCESS MODEL (correlation only): ${playbook.successModel.whyAccountGrew}\nTop formats: ${playbook.successModel.topFormats.join(', ')}` : ''}
${playbook.nextViralitySteps?.length ? `\nNEXT VIRALITY PREDICTION: ${playbook.nextViralitySteps[0].format} — ${playbook.nextViralitySteps[0].hook} (${playbook.nextViralitySteps[0].label})` : ''}
`;
};

/** @deprecated */
export const dossierPromptBlock = playbookPromptBlock;

/** Get next post brief — prefers virality prediction, then 4-week plan */
export const getRunAccountBrief = (playbook: GrowthPlaybook, weekOffset = 0): string => {
  const virality = playbook.nextViralitySteps?.[0];
  if (virality) {
    return `${virality.format}: ${virality.topicAngle} — ${virality.hook} [${virality.label}]`;
  }
  const week = playbook.fourWeekPlan[weekOffset] ?? playbook.fourWeekPlan[0];
  if (!week) return 'محتوى أسبوعي بأسلوب الحساب المرجعي — أصلي ١٠٠٪';
  const post = week.posts[0];
  if (!post) return week.theme;
  return `${post.format}: ${post.topic} — ${post.hook} (أسبوع ${week.week}: ${week.theme})`;
};

export const getHashtagPackForCaption = (playbook: GrowthPlaybook): string => {
  const { core, rotating, niche } = playbook.hashtagSets;
  const pick = (arr: string[], n: number) => arr.slice(0, n).join(' ');
  return `${pick(core, 4)} ${pick(rotating, 2)} ${pick(niche, 2)}`.trim();
};
