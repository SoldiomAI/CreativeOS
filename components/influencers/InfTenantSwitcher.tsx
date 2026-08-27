import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import { listTenants, createTenant, setActiveTenantId, getActiveTenantId } from '../../services/influencers/tenantStorage';

interface InfTenantSwitcherProps {
  onSwitch: () => void;
}

const InfTenantSwitcher: React.FC<InfTenantSwitcherProps> = ({ onSwitch }) => {
  const { t } = useI18n();
  const [tenants, setTenants] = useState(listTenants());
  const activeId = getActiveTenantId();
  const [newName, setNewName] = useState('');
  const [open, setOpen] = useState(false);

  const refresh = () => setTenants(listTenants());

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-700 bg-gray-900/80 text-gray-300 text-xs hover:border-orange-700 transition"
      >
        <span className="w-2 h-2 rounded-full bg-orange-500" />
        {tenants.find((t) => t.id === activeId)?.name ?? t('tenant.label')}
        <span className="text-gray-600">▾</span>
      </button>

      {open && (
        <div className="absolute top-full mt-2 z-50 min-w-[220px] bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-2 end-0">
          <p className="text-gray-500 text-[10px] uppercase px-2 py-1 tracking-wider">{t('tenant.switch')}</p>
          {tenants.map((tenant) => (
            <button
              key={tenant.id}
              onClick={() => {
                setActiveTenantId(tenant.id);
                refresh();
                onSwitch();
                setOpen(false);
              }}
              className={`w-full text-right px-3 py-2 rounded-lg text-sm transition ${
                tenant.id === activeId
                  ? 'bg-orange-900/30 text-orange-300'
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`}
            >
              {tenant.name}
            </button>
          ))}
          <div className="border-t border-gray-800 mt-2 pt-2 px-2 space-y-2">
            <input
              className="w-full bg-gray-950 border border-gray-700 rounded-lg px-2 py-1.5 text-white text-xs"
              placeholder={t('tenant.newName')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button
              onClick={() => {
                if (!newName.trim()) return;
                createTenant(newName.trim());
                setNewName('');
                refresh();
                onSwitch();
              }}
              className="w-full py-1.5 rounded-lg bg-orange-600/20 text-orange-400 text-xs hover:bg-orange-600/30"
            >
              + {t('tenant.create')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default InfTenantSwitcher;
