import type { StyleDossier } from './types';
import { ensureTenantContext, readTenantJson, writeTenantJson, getActiveTenantId } from './tenantStorage';

const SUFFIX = 'dossiers';

export const listDossiers = (influencerId?: string): StyleDossier[] => {
  ensureTenantContext();
  const tenantId = getActiveTenantId();
  return readTenantJson<StyleDossier[]>(SUFFIX, [])
    .filter((d) => d.tenantId === tenantId)
    .filter((d) => !influencerId || d.influencerId === influencerId);
};

export const getDossier = (id: string): StyleDossier | undefined =>
  listDossiers().find((d) => d.id === id);

export const getActiveDossierForInfluencer = (influencerId: string): StyleDossier | undefined => {
  const dossiers = listDossiers(influencerId).filter((d) => d.status === 'complete');
  return dossiers.sort((a, b) => b.synthesizedAt.localeCompare(a.synthesizedAt))[0];
};

const persist = (list: StyleDossier[]): void => {
  writeTenantJson(SUFFIX, list);
};

export const saveDossier = (dossier: StyleDossier): StyleDossier => {
  const all = readTenantJson<StyleDossier[]>(SUFFIX, []);
  const idx = all.findIndex((d) => d.id === dossier.id);
  if (idx >= 0) all[idx] = dossier;
  else all.push(dossier);
  persist(all);
  return dossier;
};

export const deleteDossier = (id: string): void => {
  const tenantId = getActiveTenantId();
  const all = readTenantJson<StyleDossier[]>(SUFFIX, []);
  persist(all.filter((d) => !(d.id === id && d.tenantId === tenantId)));
};
