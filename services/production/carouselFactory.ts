import type { InfluencerPersona } from '../influencers/types';
import type { CarouselResult, CarouselSlide, YouTubeResult } from '../influencers/types';
import type { StyleDossier, GrowthPlaybook } from '../influencers/types';
import { getPlaybook, resolvePlaybookForGeneration } from '../influencers/playbooks';
import { applyDialect, dialectPromptBlock, getDialectTable } from './bannedWords';
import { playbookPromptBlock, getHashtagPackForCaption } from './styleStudy';
import { generateWithCopilot, type CopilotGenerateResponse } from './copilotClient';

const CAROUSEL_SCHEMA = `{
  "title": "string",
  "hook": "string",
  "caption": "string (Gulf Arabic, RTL-friendly)",
  "points": ["string"],
  "slides": [
    {
      "intro": "string",
      "line1": "string",
      "hero": "string (main headline, large)",
      "line2": "string",
      "badge": "string (small label)"
    }
  ]
}`;

const YOUTUBE_SCHEMA = `{
  "title": "string",
  "script": "string (spoken Gulf Arabic)",
  "description": "string",
  "isShort": boolean,
  "tags": ["string"]
}`;

export const buildPersonaSystemPrompt = (
  persona: InfluencerPersona,
  playbook?: GrowthPlaybook | StyleDossier | null,
  accountId?: string
): string => {
  const dialectRules = dialectPromptBlock(getDialectTable());
  const personaBanned = persona.bannedWords.map((w) => `- NEVER use: "${w}"`).join('\n');
  const resolved = playbook
    ?? resolvePlaybookForGeneration(persona.id, accountId)
    ?? (persona.growthPlaybookId ? getPlaybook(persona.growthPlaybookId) : undefined);

  return `You are ${persona.name}, an ORIGINAL AI influencer for Soldiom General Trading Co. in CreativeOS.
Bio: ${persona.bio}
Visual vibe: ${persona.visualVibe}
Dialect: ${persona.dialect}

IMPORTANT: You are NOT the reference account person. Use studied public STYLE patterns only. Original content always.

VOICE RULES:
${persona.dos.map((d) => `- DO: ${d}`).join('\n')}
${persona.donts.map((d) => `- DON'T: ${d}`).join('\n')}

Hook patterns you use:
${persona.hooks.map((h) => `- ${h}`).join('\n')}

GULF DIALECT TABLE (mandatory replacements):
${dialectRules}
${personaBanned ? `\nPersona-specific banned words:\n${personaBanned}` : ''}
${resolved && 'playbookType' in resolved ? playbookPromptBlock(resolved as GrowthPlaybook) : resolved ? playbookPromptBlock(resolved as GrowthPlaybook) : ''}

Respond ONLY with valid JSON matching the requested schema. No markdown fences.`;
};

const parseJsonFromResponse = (resp: CopilotGenerateResponse): unknown | null => {
  if (resp.json) return resp.json;
  const text = resp.text ?? '';
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenceMatch?.[1]?.trim() ?? text.trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(raw.slice(start, end + 1));
    } catch { /* fall through */ }
  }
  return null;
};

const normalizeSlides = (slides: unknown[]): CarouselSlide[] =>
  slides.slice(0, 7).map((s, i) => {
    const slide = s as Record<string, string>;
    return {
      id: `slide-${i + 1}`,
      intro: slide.intro ?? '',
      line1: slide.line1 ?? '',
      hero: slide.hero ?? slide.title ?? '',
      line2: slide.line2 ?? '',
      badge: slide.badge ?? `شريحة ${i + 1}`,
    };
  });

const applyDialectToCarousel = (result: CarouselResult): CarouselResult => ({
  ...result,
  hook: applyDialect(result.hook),
  caption: applyDialect(result.caption),
  points: result.points.map((p) => applyDialect(p)),
  slides: result.slides.map((s) => ({
    ...s,
    intro: applyDialect(s.intro),
    line1: applyDialect(s.line1),
    hero: applyDialect(s.hero),
    line2: applyDialect(s.line2),
    badge: applyDialect(s.badge),
  })),
});

/** Last-resort template — clearly labeled fallback */
export const generateCarouselFallback = (
  persona: InfluencerPersona,
  brief: string
): { result: CarouselResult; source: 'fallback' } => {
  const slides: CarouselSlide[] = Array.from({ length: 6 }, (_, i) => ({
    id: `slide-${i + 1}`,
    intro: i === 0 ? persona.name : 'نصيحة',
    line1: i === 0 ? 'مرحباً 👋' : `نقطة ${i}`,
    hero: i === 0 ? brief.slice(0, 60) || 'موضوع اليوم' : `فكرة ${i} عن ${brief.slice(0, 30)}`,
    line2: 'تابع للتفاصيل ←',
    badge: i === 5 ? 'تابعنا' : `${i + 1}/6`,
  }));

  const result: CarouselResult = {
    title: `${persona.name}: ${brief.slice(0, 40)}`,
    hook: persona.hooks[0] ?? 'شنو رأيك؟',
    caption: applyDialect(
      `${persona.hooks[0] ?? ''}\n\n${brief}\n\n#تجارة #كويت #${persona.name.replace(/\s/g, '')}`
    ),
    points: slides.map((s) => s.hero),
    slides,
  };

  return { result: applyDialectToCarousel(result), source: 'fallback' };
};

export const generateCarousel = async (
  persona: InfluencerPersona,
  brief: string,
  sourceHeadline?: string,
  playbook?: GrowthPlaybook | StyleDossier | null,
  accountId?: string
): Promise<{ result: CarouselResult; source: 'copilot' | 'fallback'; error?: string }> => {
  const context = sourceHeadline ? `\nNews context: ${sourceHeadline}` : '';
  const pb = playbook ?? resolvePlaybookForGeneration(persona.id, accountId);
  const hashtagInstruction = pb && 'hashtagSets' in pb
    ? `\nInclude these hashtags in caption: ${getHashtagPackForCaption(pb as GrowthPlaybook)}`
    : '';

  const userPrompt = `Create a 6-7 slide Instagram carousel about: ${brief}${context}
${hashtagInstruction}

Caption MUST follow structure: ${pb && 'captionStructure' in pb ? (pb as GrowthPlaybook).captionStructure : 'hook → points → CTA'}

Return JSON schema:
${CAROUSEL_SCHEMA}

Requirements:
- Exactly 6 or 7 slides
- Gulf Arabic (Kuwaiti dialect) throughout
- Original content — do NOT copy reference account posts verbatim
- First slide = hook, last slide = CTA
- caption includes hashtag pack`;

  const resp = await generateWithCopilot({
    systemPrompt: buildPersonaSystemPrompt(persona, pb, accountId),
    userPrompt,
    jsonSchema: CAROUSEL_SCHEMA,
  });

  if (!resp.ok) {
    const fb = generateCarouselFallback(persona, brief);
    return { ...fb, error: resp.error };
  }

  const parsed = parseJsonFromResponse(resp) as Partial<CarouselResult> | null;
  if (!parsed?.slides?.length) {
    const fb = generateCarouselFallback(persona, brief);
    return { ...fb, error: 'Copilot returned invalid JSON — using labeled fallback' };
  }

  const result: CarouselResult = {
    title: parsed.title ?? brief,
    hook: parsed.hook ?? '',
    caption: parsed.caption ?? '',
    points: parsed.points ?? [],
    slides: normalizeSlides(parsed.slides),
  };

  // Honor the bridge's source label — never relabel fallback JSON as copilot.
  return {
    result: applyDialectToCarousel(result),
    source: resp.source === 'copilot' ? 'copilot' : 'fallback',
    error: resp.error,
  };
};

export const generateYouTube = async (
  persona: InfluencerPersona,
  brief: string,
  isShort = true,
  playbook?: GrowthPlaybook | StyleDossier | null,
  accountId?: string
): Promise<{ result: YouTubeResult; source: 'copilot' | 'fallback'; error?: string }> => {
  const pb = playbook ?? resolvePlaybookForGeneration(persona.id, accountId);
  const titleHint = pb && 'titlePatterns' in pb
    ? `Title patterns: ${(pb as GrowthPlaybook).titlePatterns.join(' | ')}`
    : '';

  const userPrompt = `Create YouTube ${isShort ? 'Short' : 'video'} content about: ${brief}
${titleHint}

Return JSON schema:
${YOUTUBE_SCHEMA}

Set isShort to ${isShort}. Gulf Arabic script. Original content only.`;

  const resp = await generateWithCopilot({
    systemPrompt: buildPersonaSystemPrompt(persona, pb, accountId),
    userPrompt,
    jsonSchema: YOUTUBE_SCHEMA,
  });

  const fallback: YouTubeResult = {
    title: `${persona.name}: ${brief.slice(0, 50)}`,
    script: applyDialect(`السلام عليكم! اليوم نتكلم عن ${brief}. ${persona.bio}`),
    description: applyDialect(`${brief}\n\nتابع ${persona.name} للمزيد.`),
    isShort,
    tags: ['تجارة', 'كويت', 'AI'],
  };

  if (!resp.ok) {
    return { result: fallback, source: 'fallback', error: resp.error };
  }

  const parsed = parseJsonFromResponse(resp) as Partial<YouTubeResult> | null;
  if (!parsed?.script) {
    return { result: fallback, source: 'fallback', error: 'Invalid YouTube JSON from Copilot' };
  }

  return {
    result: {
      title: applyDialect(parsed.title ?? fallback.title),
      script: applyDialect(parsed.script),
      description: applyDialect(parsed.description ?? fallback.description),
      isShort: parsed.isShort ?? isShort,
      tags: parsed.tags ?? fallback.tags,
    },
    source: resp.source === 'copilot' ? 'copilot' : 'fallback',
    error: resp.error,
  };
};

export const rewriteTrendInStyle = async (
  persona: InfluencerPersona,
  trendTopic: string
): Promise<{ text: string; source: 'copilot' | 'fallback'; error?: string }> => {
  const userPrompt = `Rewrite this trending topic in your voice as a carousel brief (2-3 sentences, Gulf Arabic):
"${trendTopic}"

Return JSON: { "brief": "string" }`;

  const resp = await generateWithCopilot({
    systemPrompt: buildPersonaSystemPrompt(persona),
    userPrompt,
    jsonSchema: '{ "brief": "string" }',
  });

  if (!resp.ok) {
    return {
      text: applyDialect(`بأسلوب ${persona.name}: ${trendTopic}`),
      source: 'fallback',
      error: resp.error,
    };
  }

  const parsed = parseJsonFromResponse(resp) as { brief?: string } | null;
  return {
    text: applyDialect(parsed?.brief ?? trendTopic),
    source: resp.source === 'fallback' ? 'fallback' : 'copilot',
  };
};
