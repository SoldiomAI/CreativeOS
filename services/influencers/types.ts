/** Multi-tenant influencer production — scoped data models */

export type InfluencerPlatform = 'instagram' | 'youtube' | 'tiktok' | 'threads' | 'x';
export type InfluencerStatus = 'active' | 'paused' | 'draft';

export interface Tenant {
  id: string;
  name: string;
  createdAt: string;
}

export interface SocialAccount {
  id: string;
  tenantId: string;
  influencerId: string;
  platform: InfluencerPlatform;
  handle: string;
  profileUrl?: string;
  label?: string;
  growthPlaybookId?: string;
  createdAt: string;
}

/** Public content pattern study — NOT private investigation */
export interface StyleDossier {
  id: string;
  tenantId: string;
  influencerId: string;
  sourceUrl: string;
  platform: InfluencerPlatform;
  studyType: 'public content pattern study';
  status: 'complete' | 'failed' | 'private' | 'unavailable';
  error?: string;
  postingCadence?: string;
  captionStructure?: string;
  hooks: string[];
  hashtags: string[];
  ctaPatterns: string[];
  topics: string[];
  visualPatterns?: string;
  formatMix?: string;
  citedSources: string[];
  publicSamples: string[];
  synthesizedBy: 'copilot' | 'fallback';
  synthesizedAt: string;
}

export interface HashtagSets {
  core: string[];
  rotating: string[];
  niche: string[];
}

export interface WeekPlanPost {
  day: string;
  format: string;
  topic: string;
  hook: string;
  hashtagHint: string;
}

export interface WeekPlan {
  week: number;
  theme: string;
  posts: WeekPlanPost[];
}

export interface FormatMixDetail {
  reel: string;
  carousel: string;
  youtubeShort: string;
  youtubeLong: string;
}

/** Public-metrics correlation — not causation */
export interface SuccessSignal {
  type: 'format' | 'hook' | 'hashtag' | 'cadence' | 'topic';
  value: string;
  publicMetricHint?: string;
  correlationNote: string;
}

export interface SuccessModel {
  whyAccountGrew: string;
  signals: SuccessSignal[];
  topFormats: string[];
  topHooks: string[];
  disclaimer: 'public data only — correlation not causation';
}

/** Predicted next move — labeled prediction, not guarantee */
export interface ViralityPrediction {
  format: string;
  topicAngle: string;
  hook: string;
  rationale: string;
  label: 'prediction — not a guarantee';
}

export type ToolKind = 'cli' | 'mcp';

export interface ProductionTool {
  id: string;
  name: string;
  kind: ToolKind;
  alsoAvailableAs?: ToolKind;
  purpose: string;
  limits: string[];
  costLatencyHint: string;
  whenToUse: string;
  pipelineOrder: number;
  pipelineStage: string;
}

export interface OrchestratorStepResult {
  step: string;
  toolId: string;
  status: 'done' | 'skipped' | 'failed' | 'stub';
  note?: string;
}

export interface GapProposal {
  id: string;
  missingCapability: string;
  recommendation: ToolKind;
  alsoAvailableAs?: ToolKind;
  reason: string;
  plugInHint: string;
  connectorSpecPath?: string;
  status: 'proposed' | 'accepted' | 'dismissed';
  createdAt: string;
}

export interface VideoShot {
  id: string;
  durationSec: number;
  visual: string;
  onScreenText: string;
  voiceover: string;
}

/** Full organic growth playbook — extends style dossier with hashtag packs + 4-week plan */
export interface GrowthPlaybook extends StyleDossier {
  playbookType: 'growth playbook';
  referenceHandle?: string;
  accountId?: string;
  hashtagSets: HashtagSets;
  bestTimes: string[];
  seriesPatterns: string[];
  formatMixDetail: FormatMixDetail;
  thumbnailPatterns: string[];
  titlePatterns: string[];
  organicRules: string[];
  commentHabits: string[];
  fourWeekPlan: WeekPlan[];
  successModel?: SuccessModel;
  nextViralitySteps?: ViralityPrediction[];
  appliedAt?: string;
}

export interface InfluencerPersona {
  id: string;
  tenantId: string;
  name: string;
  bio: string;
  visualVibe: string;
  dialect: string;
  bannedWords: string[];
  hooks: string[];
  dos: string[];
  donts: string[];
  /** Legacy platform list — prefer accountIds */
  platforms: InfluencerPlatform[];
  accountIds: string[];
  styleDossierId?: string;
  growthPlaybookId?: string;
  status: InfluencerStatus;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskType = 'carousel' | 'short' | 'youtube';

export type PipelineStage =
  | 'queued'
  | 'investigate'
  | 'dossier'
  | 'generate'
  | 'review'
  | 'schedule'
  | 'done'
  | 'failed';

export type TaskStatus =
  | 'queued'
  | 'generating'
  | 'review'
  | 'scheduled'
  | 'published'
  | 'failed';

export interface ProductionTask {
  id: string;
  tenantId: string;
  influencerId: string;
  accountId?: string;
  platform?: InfluencerPlatform;
  type: TaskType;
  brief: string;
  status: TaskStatus;
  pipelineStage?: PipelineStage;
  jobId?: string;
  sourceId?: string;
  result?: CarouselResult | YouTubeResult | VideoProductionResult;
  error?: string;
  generatedBy?: 'copilot' | 'fallback';
  gapProposals?: GapProposal[];
  orchestratorLog?: OrchestratorStepResult[];
  toolsUsed?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PipelineJob {
  id: string;
  tenantId: string;
  influencerId: string;
  accountId: string;
  platform: InfluencerPlatform;
  type: TaskType;
  brief: string;
  stage: PipelineStage;
  taskId?: string;
  studyUrl?: string;
  error?: string;
  logs: string[];
  gapProposals?: GapProposal[];
  orchestratorLog?: OrchestratorStepResult[];
  createdAt: string;
  updatedAt: string;
}

export type ReviewColumn = 'all' | 'review' | 'scheduled' | 'published';

export interface CarouselSlide {
  id: string;
  intro: string;
  line1: string;
  hero: string;
  line2: string;
  badge: string;
}

export interface CarouselResult {
  title: string;
  hook: string;
  caption: string;
  points: string[];
  slides: CarouselSlide[];
  scheduledAt?: string;
  blotatoPlatforms?: string[];
}

export interface YouTubeResult {
  title: string;
  script: string;
  description: string;
  isShort: boolean;
  tags: string[];
}

export interface VideoProductionResult extends YouTubeResult {
  shotList: VideoShot[];
  voiceoverText: string;
  onScreenText: string[];
  hashtags: string[];
  thumbnailTitle: string;
  renderStatus: 'stub' | 'ffmpeg' | 'none';
  renderNote?: string;
  viralityPredictionUsed?: ViralityPrediction;
}

export interface NewsSource {
  id: string;
  tenantId?: string;
  name: string;
  url: string;
  tags: string[];
  lastFetchedAt?: string;
  lastHeadline?: string;
}

export interface TrendItem {
  id: string;
  topic: string;
  source: string;
  handle?: string;
  views?: number;
  likes?: number;
  fetchedAt: string;
}

export interface ContentMetrics {
  followers: number;
  saves: number;
  shares: number;
  impressions: number;
}

export interface DecisionCard {
  id: string;
  title: string;
  insight: string;
  action: string;
  metric?: keyof ContentMetrics;
}

export interface LeaderboardEntry {
  id: string;
  title: string;
  metric: number;
  format: 'Reel' | 'Carousel' | 'Short';
  metricType: 'followers' | 'saves' | 'shares';
}

export interface IntegrationSlot {
  id: 'notion' | 'canva' | 'figma' | 'elevenlabs';
  label: string;
  connected: boolean;
  note?: string;
}

export interface PublicProfileFetchResult {
  ok: boolean;
  platform?: InfluencerPlatform;
  handle?: string;
  isPublic?: boolean;
  error?: string;
  /** Public metadata only */
  bio?: string;
  publicPosts?: Array<{
    caption?: string;
    type?: string;
    date?: string;
    time?: string;
    views?: number;
    likes?: number;
  }>;
  postingFrequency?: string;
}
