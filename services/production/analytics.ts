import type { ContentMetrics, DecisionCard, IntegrationSlot, LeaderboardEntry } from '../influencers/types';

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

/** Decision dashboard cards — original demo copy */
export const buildDecisionDashboard = (): DecisionCard[] => [
  {
    id: 'dc-reels',
    title: 'الريلز تجيب متابعين أسرع',
    insight: 'آخر ١٤ يوم: الريلز جابت ضعف متابعي الكاروسيل.',
    action: 'استخرج ريل واحد من كل كاروسيل للمراجعة',
    metric: 'followers',
  },
  {
    id: 'dc-numbers',
    title: 'الحفظ أعلى على شرائح الأرقام',
    insight: 'الشرائح اللي فيها رقم كبير (مثل ٤ مليار) تنحفظ أكثر.',
    action: 'خلي الشريحة الأولى فيها رقم صادم',
    metric: 'saves',
  },
  {
    id: 'dc-tiktok',
    title: 'تيك توك ما زال فاضي',
    insight: 'كاروسيلات جاهزة بس ما انرسلت لتيك توك أو شورتس.',
    action: 'فعّل المنصة من بطاقة النشر',
    metric: 'impressions',
  },
];

export const DEMO_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'lb-1',
    title: 'اكتب "مهتم" عشان توصلك الدليل — نسخة التاجر مو الكورس',
    metric: 607,
    format: 'Reel',
    metricType: 'followers',
  },
  {
    id: 'lb-2',
    title: 'أداة تلخّص عقود التوريد بدقيقة — والتجار ناموا عليها',
    metric: 271,
    format: 'Carousel',
    metricType: 'followers',
  },
  {
    id: 'lb-3',
    title: 'OpenAI توقف تدريب Orion — شنو يعني للتجار؟',
    metric: 253,
    format: 'Carousel',
    metricType: 'followers',
  },
  {
    id: 'lb-4',
    title: '٣ أخطاء تكلفك غرامة تأخير بالشحن البحري',
    metric: 189,
    format: 'Carousel',
    metricType: 'saves',
  },
  {
    id: 'lb-5',
    title: 'مقطع: تاجر يلغي برنامج المحاسبة بعد أداة واحدة',
    metric: 94,
    format: 'Reel',
    metricType: 'shares',
  },
];

export const buildDecisionCards = (metrics: ContentMetrics): DecisionCard[] =>
  buildDecisionDashboard();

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
