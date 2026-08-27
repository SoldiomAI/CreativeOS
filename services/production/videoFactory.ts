import type {
  GrowthPlaybook, InfluencerPersona, VideoProductionResult,
  VideoShot, ViralityPrediction,
} from '../influencers/types';
import { resolvePlaybookForGeneration } from '../influencers/playbooks';
import { buildPersonaSystemPrompt } from './carouselFactory';
import { playbookPromptBlock, getHashtagPackForCaption } from './styleStudy';
import { generateWithCopilot } from './copilotClient';
import { applyDialect } from './bannedWords';
import { getBridgeUrl } from './copilotClient';
import { getRunAccountBrief } from './styleStudy';

const VIDEO_SCHEMA = `{
  "title": "string",
  "script": "string (spoken Gulf Arabic)",
  "description": "string",
  "isShort": boolean,
  "tags": ["string"],
  "voiceoverText": "string (full narration)",
  "onScreenText": ["string (per scene)"],
  "hashtags": ["string"],
  "thumbnailTitle": "string",
  "shotList": [
    {
      "durationSec": number,
      "visual": "string (what viewer sees)",
      "onScreenText": "string",
      "voiceover": "string"
    }
  ]
}`;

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

const pickViralityStep = (playbook?: GrowthPlaybook | null): ViralityPrediction | undefined =>
  playbook?.nextViralitySteps?.[0];

export const generateVideoProduction = async (
  persona: InfluencerPersona,
  brief: string,
  isShort = true,
  playbook?: GrowthPlaybook | null,
  accountId?: string
): Promise<{ result: VideoProductionResult; source: 'copilot' | 'fallback'; error?: string }> => {
  const pb = playbook ?? resolvePlaybookForGeneration(persona.id, accountId);
  const virality = pickViralityStep(pb);
  const viralityBlock = virality
    ? `\nNEXT VIRALITY PREDICTION (use as creative direction — NOT a guarantee):\nFormat: ${virality.format}\nAngle: ${virality.topicAngle}\nHook: ${virality.hook}\nWhy: ${virality.rationale}\n`
    : '';

  const successBlock = pb?.successModel
    ? `\nSUCCESS MODEL (public correlation only):\n${pb.successModel.whyAccountGrew}\nTop formats: ${pb.successModel.topFormats.join(', ')}\nTop hooks: ${pb.successModel.topHooks.join(', ')}\n`
    : '';

  const hashtagPack = pb ? getHashtagPackForCaption(pb) : '#تجارة #كويت';

  const userPrompt = `Produce a complete ${isShort ? 'YouTube Short / Reel' : 'YouTube video'} package about: ${brief}
${viralityBlock}${successBlock}
Include: full script, shot list (3–8 shots), voiceover text, on-screen text per shot, hashtags, thumbnail title.
Hashtag pack to include: ${hashtagPack}
Original content only. Do NOT impersonate reference person.

Return JSON:
${VIDEO_SCHEMA}
Set isShort to ${isShort}.`;

  const resp = await generateWithCopilot({
    systemPrompt: buildPersonaSystemPrompt(persona, pb, accountId),
    userPrompt,
    jsonSchema: VIDEO_SCHEMA,
  });

  const fallbackShots: VideoShot[] = [
    { id: 's1', durationSec: 3, visual: 'Hook — bold text on dark orange', onScreenText: brief.slice(0, 40), voiceover: applyDialect(`اليوم نتكلم عن ${brief}`) },
    { id: 's2', durationSec: 5, visual: 'B-roll trade imagery', onScreenText: 'نقطة ١', voiceover: applyDialect('أول شي لازم تعرفه…') },
    { id: 's3', durationSec: 4, visual: 'CTA slide', onScreenText: 'تابع للمزيد', voiceover: applyDialect('شنو رأيك؟') },
  ];

  const fallback: VideoProductionResult = {
    title: `${persona.name}: ${brief.slice(0, 50)}`,
    script: applyDialect(`السلام! ${brief}. ${persona.bio}`),
    description: applyDialect(`${brief}\n\n${hashtagPack}`),
    isShort,
    tags: ['تجارة', 'كويت'],
    voiceoverText: applyDialect(`السلام! ${brief}`),
    onScreenText: fallbackShots.map((s) => s.onScreenText),
    hashtags: hashtagPack.split(/\s+/).filter(Boolean),
    thumbnailTitle: brief.slice(0, 60),
    shotList: fallbackShots,
    renderStatus: 'none',
    viralityPredictionUsed: virality,
  };

  if (!resp.ok) {
    const rendered = await attemptFfmpegRender(fallback);
    return { result: rendered, source: 'fallback', error: resp.error };
  }

  const parsed = (resp.json as Record<string, unknown> | undefined)
    ?? (resp.text ? parseJson(resp.text) : null);

  if (!parsed?.script) {
    const rendered = await attemptFfmpegRender(fallback);
    return { result: rendered, source: 'fallback', error: 'Invalid video JSON from Copilot' };
  }

  const shots = Array.isArray(parsed.shotList)
    ? (parsed.shotList as Record<string, unknown>[]).map((s, i) => ({
        id: `s${i + 1}`,
        durationSec: Number(s.durationSec ?? 3),
        visual: String(s.visual ?? ''),
        onScreenText: applyDialect(String(s.onScreenText ?? '')),
        voiceover: applyDialect(String(s.voiceover ?? '')),
      }))
    : fallbackShots;

  const result: VideoProductionResult = {
    title: applyDialect(String(parsed.title ?? fallback.title)),
    script: applyDialect(String(parsed.script)),
    description: applyDialect(String(parsed.description ?? fallback.description)),
    isShort: Boolean(parsed.isShort ?? isShort),
    tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : fallback.tags,
    voiceoverText: applyDialect(String(parsed.voiceoverText ?? parsed.script ?? '')),
    onScreenText: Array.isArray(parsed.onScreenText)
      ? parsed.onScreenText.map((t) => applyDialect(String(t)))
      : shots.map((s) => s.onScreenText),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags.map(String)
      : hashtagPack.split(/\s+/).filter(Boolean),
    thumbnailTitle: String(parsed.thumbnailTitle ?? parsed.title ?? brief.slice(0, 60)),
    shotList: shots,
    renderStatus: 'none',
    viralityPredictionUsed: virality,
  };

  const rendered = await attemptFfmpegRender(result);
  return {
    result: rendered,
    source: resp.source === 'copilot' ? 'copilot' : 'fallback',
    error: resp.error,
  };
};

/** Real render via ffmpeg if bridge detects it; otherwise labeled stub */
export const attemptFfmpegRender = async (
  pkg: VideoProductionResult
): Promise<VideoProductionResult> => {
  try {
    const res = await fetch(`${getBridgeUrl()}/ffmpeg/render-stub`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: pkg.title,
        shots: pkg.shotList,
        isShort: pkg.isShort,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as { ok?: boolean; renderStatus?: string; note?: string };
    if (data.ok && data.renderStatus === 'ffmpeg') {
      return { ...pkg, renderStatus: 'ffmpeg', renderNote: data.note ?? 'Rendered via local ffmpeg' };
    }
    return {
      ...pkg,
      renderStatus: 'stub',
      renderNote: data.note ?? '[STUB] ffmpeg not available — script + shot list only. Install ffmpeg for real MP4.',
    };
  } catch {
    return {
      ...pkg,
      renderStatus: 'stub',
      renderNote: '[STUB] Bridge unreachable — video package is script + shot list only.',
    };
  }
};

export const viralityBriefFromPlaybook = (playbook: GrowthPlaybook): string => {
  const step = playbook.nextViralitySteps?.[0];
  if (step) return `${step.format}: ${step.topicAngle} — ${step.hook}`;
  return getRunAccountBrief(playbook);
};
