import type { SocialAccount, InfluencerPlatform } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';
import { getInfluencer, saveInfluencer } from './registry';

const SUFFIX = 'accounts';

export const listAccounts = (influencerId?: string): SocialAccount[] => {
  ensureTenantContext();
  const all = readTenantJson<SocialAccount[]>(SUFFIX, []);
  const tenantId = getActiveTenantId();
  return all
    .filter((a) => a.tenantId === tenantId)
    .filter((a) => !influencerId || a.influencerId === influencerId);
};

const persist = (list: SocialAccount[]): void => {
  writeTenantJson(SUFFIX, list);
};

export const getAccount = (id: string): SocialAccount | undefined =>
  listAccounts().find((a) => a.id === id);

export const createAccount = (
  influencerId: string,
  platform: InfluencerPlatform,
  handle: string,
  profileUrl?: string,
  label?: string
): SocialAccount => {
  const tenantId = getActiveTenantId();
  const account: SocialAccount = {
    id: crypto.randomUUID?.() ?? `acc-${Date.now()}`,
    tenantId,
    influencerId,
    platform,
    handle: handle.replace(/^@/, ''),
    profileUrl,
    label,
    createdAt: new Date().toISOString(),
  };
  const all = readTenantJson<SocialAccount[]>(SUFFIX, []);
  persist([...all, account]);

  const inf = getInfluencer(influencerId);
  if (inf && !inf.accountIds.includes(account.id)) {
    saveInfluencer({ ...inf, accountIds: [...inf.accountIds, account.id] });
  }

  return account;
};

export const deleteAccount = (id: string): void => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<SocialAccount[]>(SUFFIX, []);
  persist(all.filter((a) => !(a.id === id && a.tenantId === tenantId)));
};

export const saveAccountPlaybook = (accountId: string, playbookId: string): void => {
  const all = readTenantJson<SocialAccount[]>(SUFFIX, []);
  persist(all.map((a) => (a.id === accountId ? { ...a, growthPlaybookId: playbookId } : a)));
};

export const bindAccountToInfluencer = (
  influencerId: string,
  accountId: string
): void => {
  const acc = getAccount(accountId);
  if (!acc) return;
  const all = readTenantJson<SocialAccount[]>(SUFFIX, []);
  persist(
    all.map((a) =>
      a.id === accountId ? { ...a, influencerId } : a
    )
  );
};
