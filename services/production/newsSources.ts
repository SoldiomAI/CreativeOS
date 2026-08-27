import type { NewsSource, TrendItem } from '../influencers/types';

const LS_SOURCES = 'creativeos.newsSources';
const LS_TRENDS = 'creativeos.trendRadar';
const LS_SOURCES_VER = 'creativeos.newsSources.v2';

const emit = (): void => {
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const listSources = (): NewsSource[] => {
  try {
    const ver = localStorage.getItem(LS_SOURCES_VER);
    if (ver !== '2') {
      localStorage.removeItem(LS_SOURCES);
      localStorage.setItem(LS_SOURCES_VER, '2');
    }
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

export const fetchSourceNow = async (source: NewsSource): Promise<NewsSource> => {
  let headline = '';
  try {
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
    if (!raw) return getSeedTrends();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return getSeedTrends();
    return parsed as TrendItem[];
  } catch {
    return getSeedTrends();
  }
};

export const saveTrends = (trends: TrendItem[]): void => {
  localStorage.setItem(LS_TRENDS, JSON.stringify(trends));
  emit();
};

export const refreshTrendRadar = async (): Promise<TrendItem[]> => {
  await fetchAllSources();
  const trends = getSeedTrends();
  saveTrends(trends);
  return trends;
};

function getSeedSources(): NewsSource[] {
  const seeds: NewsSource[] = [
    {
      id: 'src-tradewire',
      name: 'TradeWire Gulf',
      url: 'https://tradewire.example/gulf',
      tags: ['Instagram', 'صناعة المحتوى', 'تجارة'],
    },
    {
      id: 'src-chipdesk',
      name: 'ChipDesk Daily',
      url: 'https://chipdesk.example/daily',
      tags: ['social', 'أدوات فيديو'],
    },
    {
      id: 'src-contract',
      name: 'Contract Lab',
      url: 'https://contractlab.example/briefs',
      tags: ['Instagram', 'أدوات فيديو'],
    },
    {
      id: 'src-harbor',
      name: 'Harbor Freight Notes',
      url: 'https://harbornotes.example/logistics',
      tags: ['social', 'صناعة المحتوى'],
    },
    {
      id: 'src-visor',
      name: 'Visor AI Brief',
      url: 'https://visorai.example/briefs',
      tags: ['Instagram', 'تجارة'],
    },
  ];
  localStorage.setItem(LS_SOURCES, JSON.stringify(seeds));
  return seeds;
}

function getSeedTrends(): TrendItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'trend-1',
      topic: 'وكيل يقرأ فاتورة المورد ويحدّث المخزون لحاله',
      source: 'stockpilot.ai',
      handle: '@stockpilot.ai',
      views: 2_400_000,
      likes: 118_000,
      fetchedAt: now,
    },
    {
      id: 'trend-2',
      topic: 'مقطع: تاجر يلغي برنامج المحاسبة بعد أداة واحدة',
      source: 'ledgerfast',
      handle: '@ledgerfast',
      views: 910_000,
      likes: 42_000,
      fetchedAt: now,
    },
    {
      id: 'trend-3',
      topic: 'شريحة مقارنة: شحن بحري ضد جوي هالأسبوع',
      source: 'gulfroutes',
      handle: '@gulfroutes',
      views: 640_000,
      likes: 31_000,
      fetchedAt: now,
    },
    {
      id: 'trend-4',
      topic: 'صوت روبوت يشرح بند غرامة التأخير باللهجة',
      source: 'clausevoice',
      handle: '@clausevoice',
      views: 1_100_000,
      likes: 77_000,
      fetchedAt: now,
    },
    {
      id: 'trend-5',
      topic: 'فلتر يخفي أسعار الجملة عن الكاميرا في المعرض',
      source: 'boothshield',
      handle: '@boothshield',
      views: 380_000,
      likes: 19_000,
      fetchedAt: now,
    },
  ];
}
