/**
 * Gulf dialect banned-word table — applied on every Copilot generation.
 * Maps formal MSA / generic terms → Kuwaiti-Gulf dialect equivalents.
 */

export interface DialectEntry {
  banned: string;
  replacement: string;
  note?: string;
}

export const DEFAULT_DIALECT_TABLE: DialectEntry[] = [
  { banned: 'كيف', replacement: 'شلون', note: 'how' },
  { banned: 'لماذا', replacement: 'ليش', note: 'why' },
  { banned: 'أين', replacement: 'وين', note: 'where' },
  { banned: 'هذا', replacement: 'ذا', note: 'this (m)' },
  { banned: 'هذه', replacement: 'ذي', note: 'this (f)' },
  { banned: 'جداً', replacement: 'وايد', note: 'very' },
  { banned: 'كثير', replacement: 'وايد', note: 'a lot' },
  { banned: 'الآن', replacement: 'الحين', note: 'now' },
  { banned: 'أريد', replacement: 'أبي', note: 'I want' },
  { banned: 'ماذا', replacement: 'شنو', note: 'what' },
  { banned: 'معك', replacement: 'وياك', note: 'with you' },
  { banned: 'لديك', replacement: 'عندك', note: 'you have' },
  { banned: 'سوف', replacement: 'بـ', note: 'will (future)' },
  { banned: 'ممتاز', replacement: 'زين', note: 'great' },
  { banned: 'جيد', replacement: 'زين', note: 'good' },
  { banned: 'أيضاً', replacement: 'بعد', note: 'also' },
  { banned: 'لكن', replacement: 'بس', note: 'but' },
  { banned: 'ربما', replacement: 'يمكن', note: 'maybe' },
  { banned: 'مشكلة', replacement: 'مشكلة', note: 'keep — already Gulf-friendly' },
  { banned: 'أفضل', replacement: 'أحسن', note: 'better' },
];

const LS_DIALECT = 'creativeos.dialectTable';

export const getDialectTable = (): DialectEntry[] => {
  try {
    const raw = localStorage.getItem(LS_DIALECT);
    if (!raw) return DEFAULT_DIALECT_TABLE;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_DIALECT_TABLE;
    return parsed.filter(
      (e): e is DialectEntry =>
        !!e && typeof e.banned === 'string' && typeof e.replacement === 'string'
    );
  } catch {
    return DEFAULT_DIALECT_TABLE;
  }
};

export const saveDialectTable = (table: DialectEntry[]): void => {
  localStorage.setItem(LS_DIALECT, JSON.stringify(table));
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const applyDialect = (text: string, table: DialectEntry[] = getDialectTable()): string => {
  let result = text;
  for (const { banned, replacement } of table) {
    if (banned === replacement) continue;
    const regex = new RegExp(banned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    result = result.replace(regex, replacement);
  }
  return result;
};

export const dialectPromptBlock = (table: DialectEntry[] = getDialectTable()): string =>
  table
    .filter((e) => e.banned !== e.replacement)
    .map((e) => `- NEVER use "${e.banned}" — use "${e.replacement}" instead`)
    .join('\n');
