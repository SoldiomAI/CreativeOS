import type { InfluencerPersona, InfluencerPlatform, InfluencerStatus } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';

const SUFFIX = 'influencers';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listInfluencers = (): InfluencerPersona[] => {
  ensureTenantContext();
  const tenantId = getActiveTenantId();
  const raw = readTenantJson<InfluencerPersona[]>(SUFFIX, []);
  const scoped = raw.filter((i) => i.tenantId === tenantId);
  if (scoped.length === 0) return seedInfluencers(tenantId);
  return scoped.map(normalizeInfluencer);
};

const persist = (list: InfluencerPersona[]): void => {
  writeTenantJson(SUFFIX, list);
  emit();
};

const normalizeInfluencer = (p: InfluencerPersona): InfluencerPersona => ({
  ...p,
  accountIds: p.accountIds ?? [],
  tenantId: p.tenantId ?? getActiveTenantId(),
});

export const getInfluencer = (id: string): InfluencerPersona | undefined =>
  listInfluencers().find((i) => i.id === id);

export const saveInfluencer = (persona: InfluencerPersona): InfluencerPersona => {
  const list = listInfluencers();
  const idx = list.findIndex((i) => i.id === persona.id);
  const updated = normalizeInfluencer({ ...persona, updatedAt: new Date().toISOString() });
  if (idx >= 0) list[idx] = updated;
  else list.push(updated);
  persist(list);
  return updated;
};

export const createInfluencer = (
  partial: Pick<InfluencerPersona, 'name' | 'bio' | 'visualVibe' | 'platforms'> &
    Partial<Omit<InfluencerPersona, 'id' | 'createdAt' | 'updatedAt' | 'name' | 'bio' | 'visualVibe' | 'platforms' | 'tenantId'>>
): InfluencerPersona => {
  const now = new Date().toISOString();
  const persona: InfluencerPersona = {
    id: crypto.randomUUID?.() ?? `inf-${Date.now()}`,
    tenantId: getActiveTenantId(),
    name: partial.name,
    bio: partial.bio,
    visualVibe: partial.visualVibe,
    dialect: partial.dialect ?? 'كويتي — ودّي ومباشر',
    bannedWords: partial.bannedWords ?? [],
    hooks: partial.hooks ?? [],
    dos: partial.dos ?? [],
    donts: partial.donts ?? [],
    platforms: partial.platforms,
    accountIds: partial.accountIds ?? [],
    styleDossierId: partial.styleDossierId,
    growthPlaybookId: partial.growthPlaybookId,
    status: partial.status ?? 'active',
    avatarColor: partial.avatarColor ?? pickColor(),
    createdAt: now,
    updatedAt: now,
  };
  return saveInfluencer(persona);
};

export const attachPlaybookToInfluencer = (influencerId: string, playbookId: string): void => {
  const inf = getInfluencer(influencerId);
  if (!inf) return;
  saveInfluencer({ ...inf, growthPlaybookId: playbookId, styleDossierId: playbookId });
};

/** @deprecated use attachPlaybookToInfluencer */
export const attachDossierToInfluencer = attachPlaybookToInfluencer;

export const deleteInfluencer = (id: string): void => {
  persist(listInfluencers().filter((i) => i.id !== id));
};

const pickColor = (): string => {
  const colors = ['#f97316', '#fb923c', '#ea580c', '#fdba74', '#c2410c'];
  return colors[Math.floor(Math.random() * colors.length)];
};

function seedInfluencers(tenantId: string): InfluencerPersona[] {
  const now = new Date().toISOString();
  const seeds: InfluencerPersona[] = [
    {
      id: `inf-sara-${tenantId.slice(-6)}`,
      tenantId,
      name: 'سارة التجارية',
      bio: 'خبيرة تجارة إقليمية — تشرح الأسواق والفرص للتجار الخليجيين بلغة بسيطة.',
      visualVibe: 'داكن + برتقالي — بطاقات نظيفة، أيقونات تجارية',
      dialect: 'كويتي — ودّي، مباشر، بدون تعقيد',
      bannedWords: [],
      hooks: ['شنو اللي يغيّر السوق؟', 'تاجر؟ اسمع هالنصيحة'],
      dos: ['استخدم أرقام حقيقية', 'اختصر الجمل', 'ختم بسؤال'],
      donts: ['لا تذكر أسماء حقيقية', 'لا FOMO مبالغ', 'لا MSA رسمي'],
      platforms: ['instagram', 'youtube'] as InfluencerPlatform[],
      accountIds: [],
      status: 'active' as InfluencerStatus,
      avatarColor: '#f97316',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `inf-nasser-${tenantId.slice(-6)}`,
      tenantId,
      name: 'ناصر التقني',
      bio: 'يترجم أدوات الذكاء الاصطناعي للأعمال — فيديوهات قصيرة + كاروسيلات تعليمية.',
      visualVibe: 'سايبربunk خفيف — خطوط monospace، لمسات برتقالية',
      dialect: 'خليجي — شبابي، تقني بس مفهوم',
      bannedWords: [],
      hooks: ['AI مو بس ChatGPT', 'شلون توفر ٣ ساعات بالأسبوع؟'],
      dos: ['مثال عملي واحد', 'CTA واضح', 'لهجة محلية'],
      donts: ['لا jargon بدون شرح', 'لا وعود مبالغ فيها'],
      platforms: ['instagram', 'youtube', 'tiktok'] as InfluencerPlatform[],
      accountIds: [],
      status: 'active' as InfluencerStatus,
      avatarColor: '#fb923c',
      createdAt: now,
      updatedAt: now,
    },
  ];
  persist(seeds);
  return seeds;
}
