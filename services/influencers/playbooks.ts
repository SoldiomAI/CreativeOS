import type { GrowthPlaybook, StyleDossier } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';
import { getInfluencer, saveInfluencer } from './registry';
import { saveAccountPlaybook } from './accounts';

const SUFFIX = 'playbooks';

export const listPlaybooks = (influencerId?: string, accountId?: string): GrowthPlaybook[] => {
  ensureTenantContext();
  const tenantId = getActiveTenantId();
  return readTenantJson<GrowthPlaybook[]>(SUFFIX, [])
    .filter((p) => p.tenantId === tenantId)
    .filter((p) => !influencerId || p.influencerId === influencerId)
    .filter((p) => !accountId || p.accountId === accountId);
};

export const getPlaybook = (id: string): GrowthPlaybook | undefined =>
  listPlaybooks().find((p) => p.id === id);

export const getActivePlaybookForInfluencer = (influencerId: string): GrowthPlaybook | undefined => {
  const inf = getInfluencer(influencerId);
  if (inf?.growthPlaybookId) {
    const pb = getPlaybook(inf.growthPlaybookId);
    if (pb?.status === 'complete') return pb;
  }
  const applied = listPlaybooks(influencerId).filter((p) => p.status === 'complete' && p.appliedAt);
  if (applied.length) {
    return applied.sort((a, b) => (b.appliedAt ?? '').localeCompare(a.appliedAt ?? ''))[0];
  }
  const complete = listPlaybooks(influencerId).filter((p) => p.status === 'complete');
  return complete.sort((a, b) => b.synthesizedAt.localeCompare(a.synthesizedAt))[0];
};

export const getActivePlaybookForAccount = (accountId: string): GrowthPlaybook | undefined => {
  const applied = listPlaybooks(undefined, accountId).filter((p) => p.status === 'complete' && p.appliedAt);
  if (applied.length) {
    return applied.sort((a, b) => (b.appliedAt ?? '').localeCompare(a.appliedAt ?? ''))[0];
  }
  return listPlaybooks().find((p) => p.accountId === accountId && p.status === 'complete');
};

const persist = (list: GrowthPlaybook[]): void => {
  writeTenantJson(SUFFIX, list);
};

export const savePlaybook = (playbook: GrowthPlaybook): GrowthPlaybook => {
  const all = readTenantJson<GrowthPlaybook[]>(SUFFIX, []);
  const idx = all.findIndex((p) => p.id === playbook.id);
  if (idx >= 0) all[idx] = playbook;
  else all.push(playbook);
  persist(all);
  return playbook;
};

export const applyPlaybook = (
  playbookId: string,
  influencerId: string,
  accountId?: string
): GrowthPlaybook | undefined => {
  const pb = getPlaybook(playbookId);
  if (!pb || pb.status !== 'complete') return undefined;

  const applied: GrowthPlaybook = {
    ...pb,
    influencerId,
    accountId,
    appliedAt: new Date().toISOString(),
  };
  savePlaybook(applied);

  const inf = getInfluencer(influencerId);
  if (inf) {
    saveInfluencer({ ...inf, growthPlaybookId: playbookId, styleDossierId: playbookId });
  }
  if (accountId) {
    saveAccountPlaybook(accountId, playbookId);
  }

  return applied;
};

export const resolvePlaybookForGeneration = (
  influencerId: string,
  accountId?: string
): GrowthPlaybook | undefined => {
  if (accountId) {
    const accPb = getActivePlaybookForAccount(accountId);
    if (accPb) return accPb;
  }
  return getActivePlaybookForInfluencer(influencerId);
};

// Dossier API compat
export const getActiveDossierForInfluencer = getActivePlaybookForInfluencer;
export const getDossier = (id: string): StyleDossier | undefined => getPlaybook(id);
export const saveDossier = (d: StyleDossier): StyleDossier => savePlaybook(d as GrowthPlaybook);
export const listDossiers = listPlaybooks;
