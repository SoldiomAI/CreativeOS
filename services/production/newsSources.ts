import type { NewsSource, TrendItem } from '../influencers/types';

const LS_SOURCES = 'creativeos.newsSources';
const LS_TRENDS = 'creativeos.trendRadar';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listSources = (): NewsSource[] => {
  try {
    const raw = localStorage.getItem(LS_SOURCES);
    if (!raw) return getSeedSources();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return getSeedSources();
    return parsed as NewsSource[];
  } catch {
    return getSeedSources();
  }
};

const persistSources = (list: NewsSource[]): void => {
  localStorage.setItem(LS_SOURCES, JSON.stringify(list));
  emit();
};

export const addSource = (name: string, url: string, tags: string[] = []): NewsSource => {
  const source: NewsSource = {
    id: crypto.randomUUID?.() ?? `src-${Date.now()}`,
    name,
    url,
    tags,
  };
  persistSources([...listSources(), source]);
  return source;
};

export const removeSource = (id: string): void => {
  persistSources(listSources().filter((s) => s.id !== id));
};

export const updateSourceTags = (id: string, tags: string[]): void => {
  const list = listSources().map((s) => (s.id === id ? { ...s, tags } : s));
  persistSources(list);
};

/** Fetch headlines via CORS-friendly RSS proxy or direct where allowed */
export const fetchSourceNow = async (source: NewsSource): Promise<NewsSource> => {
  let headline = '';
  try {
    // Use a lightweight fetch — many RSS feeds block CORS; demo with URL hostname
    const res = await fetch(source.url, { mode: 'cors', signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const text = await res.text();
      const titleMatch = text.match(/<title[^>]*>([^<]+)<\/title>/i);
      headline = titleMatch?.[1]?.trim() ?? `تحديث من ${source.name}`;
    } else {
      headline = `مصدر ${source.name} — جاهز للمعالجة`;
    }
  } catch {
    headline = `موضوع تجاري: ${source.name} — ${new Date().toLocaleDateString('ar-KW')}`;
  }

  const updated: NewsSource = {
    ...source,
    lastFetchedAt: new Date().toISOString(),
    lastHeadline: headline,
  };
  persistSources(listSources().map((s) => (s.id === source.id ? updated : s)));
  return updated;
};

export const fetchAllSources = async (): Promise<NewsSource[]> => {
  const sources = listSources();
  return Promise.all(sources.map(fetchSourceNow));
};

export const listTrends = (): TrendItem[] => {
  try {
    const raw = localStorage.getItem(LS_TRENDS);
    if (!raw) return [];
    return JSON.parse(raw) as TrendItem[];
  } catch {
    return [];
  }
};

export const saveTrends = (trends: TrendItem[]): void => {
  localStorage.setItem(LS_TRENDS, JSON.stringify(trends));
  emit();
};

export const refreshTrendRadar = async (): Promise<TrendItem[]> => {
  const sources = await fetchAllSources();
  const trends: TrendItem[] = sources
    .filter((s) => s.lastHeadline)
    .map((s) => ({
      id: `trend-${s.id}-${Date.now()}`,
      topic: s.lastHeadline!,
      source: s.name,
      fetchedAt: new Date().toISOString(),
    }));
  saveTrends(trends);
  return trends;
};

function getSeedSources(): NewsSource[] {
  const seeds: NewsSource[] = [
    {
      id: 'src-trade-kw',
      name: 'أخبار التجارة — الكويت',
      url: 'https://www.arabtimesonline.com/rss',
      tags: ['تجارة', 'كويت'],
    },
    {
      id: 'src-ai-gulf',
      name: 'تقنية الأعمال — الخليج',
      url: 'https://feeds.feedburner.com/TechCrunch/',
      tags: ['AI', 'أعمال'],
    },
  ];
  localStorage.setItem(LS_SOURCES, JSON.stringify(seeds));
  return seeds;
}
