import type { ContentMetrics, DecisionCard, IntegrationSlot } from '../influencers/types';

/** Demo metrics — replace with real analytics connector later */
export const getDemoMetrics = (influencerId: string): ContentMetrics => {
  const seed = influencerId.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return {
    followers: 1200 + (seed % 8000),
    saves: 45 + (seed % 200),
    shares: 12 + (seed % 80),
    impressions: 8000 + (seed % 40000),
  };
};

export const buildDecisionCards = (metrics: ContentMetrics): DecisionCard[] => [
  {
    id: 'dc-saves',
    title: 'مين جاب شنو — الحفظ',
    insight: `${metrics.saves} حفظ — المحتوى التعليمي يتفوق`,
    action: 'كرّر تنسيق الكاروسيل ٦ شرائح + CTA',
    metric: 'saves',
  },
  {
    id: 'dc-shares',
    title: 'مين جاب شنو — المشاركة',
    insight: `${metrics.shares} مشاركة — الخطاف الأول يشتغل`,
    action: 'اختبر ٣ خطافات جديدة الأسبوع القادم',
    metric: 'shares',
  },
  {
    id: 'dc-followers',
    title: 'مين جاب شنو — المتابعين',
    insight: `${metrics.followers.toLocaleString('ar-KW')} متابع`,
    action: 'زِد نشر Reels + كاروسيل إلى ٤/أسبوع',
    metric: 'followers',
  },
  {
    id: 'dc-impressions',
    title: 'الوصول',
    insight: `${metrics.impressions.toLocaleString('ar-KW')} ظهور`,
    action: 'جدول Blotato: IG + Threads معاً',
    metric: 'impressions',
  },
];

export const getIntegrationSlots = (): IntegrationSlot[] => [
  { id: 'notion', label: 'Notion', connected: false, note: 'Content calendar sync' },
  { id: 'canva', label: 'Canva', connected: false, note: 'Design handoff' },
  { id: 'figma', label: 'Figma', connected: false, note: 'Slide templates' },
  { id: 'elevenlabs', label: 'ElevenLabs', connected: false, note: 'Voice for Reels' },
];

export const toggleIntegration = (id: IntegrationSlot['id']): IntegrationSlot[] => {
  const slots = getIntegrationSlots().map((s) =>
    s.id === id ? { ...s, connected: !s.connected } : s
  );
  localStorage.setItem('creativeos.integrations', JSON.stringify(slots));
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
  return slots;
};

export const loadIntegrations = (): IntegrationSlot[] => {
  try {
    const raw = localStorage.getItem('creativeos.integrations');
    if (!raw) return getIntegrationSlots();
    return JSON.parse(raw) as IntegrationSlot[];
  } catch {
    return getIntegrationSlots();
  }
};
