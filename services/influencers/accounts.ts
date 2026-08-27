import type { SocialAccount, InfluencerPlatform, ConnectionStatus } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';
import { getInfluencer, saveInfluencer } from './registry';

const SUFFIX = 'accounts';

const normalizeAccount = (raw: Partial<SocialAccount> & { id: string; tenantId: string; influencerId: string; handle: string }): SocialAccount => {
  const dest = raw.destination ?? raw.platform ?? 'instagram';
  return {
    id: raw.id,
    tenantId: raw.tenantId,
    influencerId: raw.influencerId,
    destination: dest,
    platform: dest,
    handle: raw.handle.replace(/^@/, ''),
    profileUrl: raw.profileUrl,
    label: raw.label,
    goal: raw.goal ?? '',
    referenceUrl: raw.referenceUrl ?? '',
    connectionStatus: raw.connectionStatus ?? 'disconnected',
    growthPlaybookId: raw.growthPlaybookId,
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
};

export const listAccounts = (influencerId?: string): SocialAccount[] => {
  ensureTenantContext();
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []);
  const tenantId = getActiveTenantId();
  return all
    .map((a) => normalizeAccount(a as SocialAccount))
    .filter((a) => a.tenantId === tenantId)
    .filter((a) => !influencerId || a.influencerId === influencerId);
};

const persist = (list: SocialAccount[]): void => {
  writeTenantJson(SUFFIX, list);
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

export const getAccount = (id: string): SocialAccount | undefined =>
  listAccounts().find((a) => a.id === id);

export const createAccount = (
  influencerId: string,
  destination: InfluencerPlatform,
  handle: string,
  profileUrl?: string,
  label?: string
): SocialAccount => {
  const tenantId = getActiveTenantId();
  const account = normalizeAccount({
    id: crypto.randomUUID?.() ?? `acc-${Date.now()}`,
    tenantId,
    influencerId,
    destination,
    platform: destination,
    handle,
    profileUrl,
    label,
    goal: '',
    referenceUrl: '',
    connectionStatus: 'disconnected',
    createdAt: new Date().toISOString(),
  });
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []).map((a) => normalizeAccount(a as SocialAccount));
  persist([...all, account]);

  const inf = getInfluencer(influencerId);
  if (inf && !inf.accountIds.includes(account.id)) {
    saveInfluencer({ ...inf, accountIds: [...inf.accountIds, account.id] });
  }

  return account;
};

export const updateAccount = (
  accountId: string,
  patch: Partial<Pick<SocialAccount, 'goal' | 'referenceUrl' | 'connectionStatus' | 'handle' | 'profileUrl' | 'label' | 'destination'>>
): SocialAccount | undefined => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []).map((a) => normalizeAccount(a as SocialAccount));
  const idx = all.findIndex((a) => a.id === accountId && a.tenantId === tenantId);
  if (idx < 0) return undefined;
  const next = { ...all[idx], ...patch };
  if (patch.destination) next.platform = patch.destination;
  all[idx] = normalizeAccount(next);
  persist(all);
  return all[idx];
};

export const deleteAccount = (id: string): void => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []).map((a) => normalizeAccount(a as SocialAccount));
  persist(all.filter((a) => !(a.id === id && a.tenantId === tenantId)));
};

export const saveAccountPlaybook = (accountId: string, playbookId: string): void => {
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []).map((a) => normalizeAccount(a as SocialAccount));
  persist(all.map((a) => (a.id === accountId ? { ...a, growthPlaybookId: playbookId } : a)));
};

export const bindAccountToInfluencer = (influencerId: string, accountId: string): void => {
  const all = readTenantJson<Partial<SocialAccount>[]>(SUFFIX, []).map((a) => normalizeAccount(a as SocialAccount));
  persist(all.map((a) => (a.id === accountId ? { ...a, influencerId } : a)));
};

/** Account must have goal + public reference before شغّل الحساب */
export const accountReadyForProduction = (account: SocialAccount | undefined): boolean =>
  !!account?.goal?.trim() && !!account?.referenceUrl?.trim();

export const canLivePublish = (account: SocialAccount | undefined): boolean =>
  account?.connectionStatus === 'connected';

export const setConnectionStatus = (accountId: string, status: ConnectionStatus): SocialAccount | undefined =>
  updateAccount(accountId, { connectionStatus: status });
