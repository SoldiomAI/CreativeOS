/**
 * Multi-tenant storage — all influencer production data scoped by tenant.
 * Login-lite: tenant switcher selects active tenant; data isolated in localStorage.
 */

import type { Tenant } from './types';

const LS_TENANTS = 'creativeos.tenants';
const LS_ACTIVE_TENANT = 'creativeos.activeTenantId';
const LS_MIGRATED = 'creativeos.tenantMigrated.v1';

export const getActiveTenantId = (): string => {
  try {
    const id = localStorage.getItem(LS_ACTIVE_TENANT);
    if (id) return id;
  } catch { /* fall through */ }
  const tenants = listTenantsRaw();
  return tenants[0]?.id ?? 'tenant-default';
};

export const setActiveTenantId = (id: string): void => {
  localStorage.setItem(LS_ACTIVE_TENANT, id);
  window.dispatchEvent(new CustomEvent('creativeos:tenant-changed'));
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

/** Tenant-scoped localStorage key */
export const tenantKey = (suffix: string): string =>
  `creativeos.t.${getActiveTenantId()}.${suffix}`;

export const readTenantJson = <T>(suffix: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(tenantKey(suffix));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const writeTenantJson = (suffix: string, data: unknown): void => {
  localStorage.setItem(tenantKey(suffix), JSON.stringify(data));
  window.dispatchEvent(new CustomEvent('creativeos:influencers-changed'));
};

function listTenantsRaw(): Tenant[] {
  try {
    const raw = localStorage.getItem(LS_TENANTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const persistTenants = (list: Tenant[]): void => {
  localStorage.setItem(LS_TENANTS, JSON.stringify(list));
};

export const listTenants = (): Tenant[] => {
  migrateLegacyIfNeeded();
  let tenants = listTenantsRaw();
  if (tenants.length === 0) {
    tenants = [createTenant('Soldiom Trading Co.')];
  }
  return tenants;
};

export const getTenant = (id: string): Tenant | undefined =>
  listTenants().find((t) => t.id === id);

export const createTenant = (name: string): Tenant => {
  const tenant: Tenant = {
    id: crypto.randomUUID?.() ?? `tenant-${Date.now()}`,
    name: name.trim(),
    createdAt: new Date().toISOString(),
  };
  persistTenants([...listTenantsRaw(), tenant]);
  if (!localStorage.getItem(LS_ACTIVE_TENANT)) {
    setActiveTenantId(tenant.id);
  }
  return tenant;
};

/** One-time migration from pre-tenant global keys → default tenant */
function migrateLegacyIfNeeded(): void {
  if (localStorage.getItem(LS_MIGRATED)) return;

  const defaultTenant = listTenantsRaw()[0] ?? createTenant('Soldiom Trading Co.');
  setActiveTenantId(defaultTenant.id);

  const legacyMap: Array<[string, string]> = [
    ['creativeos.influencers', 'influencers'],
    ['creativeos.productionTasks', 'tasks'],
    ['creativeos.newsSources', 'sources'],
    ['creativeos.trendRadar', 'trends'],
    ['creativeos.blotatoSchedules', 'schedules'],
    ['creativeos.integrations', 'integrations'],
  ];

  for (const [legacyKey, suffix] of legacyMap) {
    const raw = localStorage.getItem(legacyKey);
    if (raw && !localStorage.getItem(tenantKey(suffix))) {
      localStorage.setItem(`creativeos.t.${defaultTenant.id}.${suffix}`, raw);
    }
  }

  localStorage.setItem(LS_MIGRATED, '1');
}

export const ensureTenantContext = (): string => {
  migrateLegacyIfNeeded();
  return getActiveTenantId();
};
