/** First-class AI influencer entities in CreativeOS */

export type InfluencerPlatform = 'instagram' | 'youtube' | 'tiktok' | 'threads' | 'x';
export type InfluencerStatus = 'active' | 'paused' | 'draft';

export interface InfluencerPersona {
  id: string;
  name: string;
  bio: string;
  visualVibe: string;
  dialect: string;
  bannedWords: string[];
  hooks: string[];
  dos: string[];
  donts: string[];
  platforms: InfluencerPlatform[];
  status: InfluencerStatus;
  avatarColor: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskType = 'carousel' | 'short' | 'youtube';
export type TaskStatus = 'queued' | 'generating' | 'review' | 'scheduled' | 'published' | 'failed';

export interface ProductionTask {
  id: string;
  influencerId: string;
  type: TaskType;
  brief: string;
  status: TaskStatus;
  sourceId?: string;
  result?: CarouselResult | YouTubeResult;
  error?: string;
  generatedBy?: 'copilot' | 'fallback';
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

export interface NewsSource {
  id: string;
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
