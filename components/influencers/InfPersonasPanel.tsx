import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { InfluencerPersona, InfluencerPlatform } from '../../services/influencers/types';
import { createInfluencer } from '../../services/influencers/registry';
import { listAccounts, createAccount, deleteAccount } from '../../services/influencers/accounts';
import { getActivePlaybookForInfluencer, getActivePlaybookForAccount } from '../../services/influencers/playbooks';
import InfStyleStudyModal from './InfStyleStudyModal';
import InfPlaybookPanel from './InfPlaybookPanel';

interface InfPersonasPanelProps {
  influencers: InfluencerPersona[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}

const PLATFORMS: InfluencerPlatform[] = ['instagram', 'youtube', 'tiktok', 'threads', 'x'];

const InfPersonasPanel: React.FC<InfPersonasPanelProps> = ({
  influencers, selectedId, onSelect, onRefresh,
}) => {
  const { t } = useI18n();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', bio: '', visualVibe: '' });
  const [showStudy, setShowStudy] = useState(false);
  const [accPlatform, setAccPlatform] = useState<InfluencerPlatform>('instagram');
  const [accHandle, setAccHandle] = useState('');
  const [accUrl, setAccUrl] = useState('');

  const selected = influencers.find((i) => i.id === selectedId);
  const accounts = selectedId ? listAccounts(selectedId) : [];
  const playbook = selectedId ? getActivePlaybookForInfluencer(selectedId) : undefined;

  const addAccount = () => {
    if (!selectedId || !accHandle.trim()) return;
    createAccount(selectedId, accPlatform, accHandle.trim(), accUrl.trim() || undefined);
    setAccHandle('');
    setAccUrl('');
    onRefresh();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5 animate-fade-in">
      <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-white font-bold">{t('inf.registry.title')}</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition"
          >
            + {t('inf.registry.create')}
          </button>
        </div>

        {showForm && (
          <div className="space-y-2 mb-4 p-4 bg-gray-950/50 rounded-xl border border-orange-900/20">
            <input className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <textarea className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm h-20 focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.bio')} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            <input className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.vibe')} value={form.visualVibe} onChange={(e) => setForm({ ...form, visualVibe: e.target.value })} />
            <button
              onClick={() => {
                if (!form.name.trim()) return;
                const p = createInfluencer({ ...form, platforms: ['instagram'] });
                onSelect(p.id);
                setShowForm(false);
                setForm({ name: '', bio: '', visualVibe: '' });
                onRefresh();
              }}
              className="w-full py-2.5 rounded-full bg-orange-600 text-white text-sm font-bold"
            >
              {t('inf.registry.save')}
            </button>
          </div>
        )}

        <div className="space-y-2">
          {influencers.map((inf) => (
            <button key={inf.id} onClick={() => onSelect(inf.id)}
              className={`w-full p-3 rounded-xl border transition text-right flex items-center gap-3 ${
                selectedId === inf.id ? 'border-orange-600 bg-orange-900/10' : 'border-gray-800 hover:border-gray-600'
              }`}>
              <div className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: inf.avatarColor }}>
                {inf.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-grow">
                <p className="text-white font-semibold truncate">{inf.name}</p>
                <p className="text-gray-500 text-xs">{listAccounts(inf.id).length} {t('accounts.label')}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className="space-y-4">
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
            <h3 className="text-white font-bold text-lg">{selected.name}</h3>
            <p className="text-gray-400 text-sm mt-2">{selected.bio}</p>
            <button
              onClick={() => setShowStudy(true)}
              className="mt-4 px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold"
            >
              {t('playbook.imitate')}
            </button>
          </div>

          {playbook && playbook.status === 'complete' && (
            <div className="bg-gray-900/70 border border-orange-900/30 rounded-2xl p-4">
              <InfPlaybookPanel playbook={playbook} compact={false} />
            </div>
          )}

          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
            <h4 className="text-white font-bold text-sm mb-3">{t('accounts.title')}</h4>
            <div className="space-y-2 mb-4">
              {accounts.map((acc) => {
                const accPb = getActivePlaybookForAccount(acc.id);
                return (
                  <div key={acc.id} className="p-2 rounded-lg border border-gray-800">
                    <div className="flex items-center justify-between">
                      <div className="text-right">
                        <p className="text-white text-sm">@{acc.handle}</p>
                        <p className="text-gray-500 text-xs">{acc.platform}</p>
                      </div>
                      <button onClick={() => { deleteAccount(acc.id); onRefresh(); }} className="text-red-400 text-xs">✕</button>
                    </div>
                    {accPb && (
                      <p className="text-emerald-500/80 text-[10px] mt-1">{t('playbook.activeOnAccount')}</p>
                    )}
                  </div>
                );
              })}
              {accounts.length === 0 && <p className="text-gray-600 text-xs">{t('accounts.empty')}</p>}
            </div>
            <div className="flex gap-2 flex-wrap">
              <select className="bg-gray-950 border border-gray-700 rounded-lg px-2 py-1.5 text-white text-xs"
                value={accPlatform} onChange={(e) => setAccPlatform(e.target.value as InfluencerPlatform)}>
                {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input className="flex-grow bg-gray-950 border border-gray-700 rounded-lg px-3 py-1.5 text-white text-xs"
                placeholder="@handle" value={accHandle} onChange={(e) => setAccHandle(e.target.value)} dir="ltr" />
              <button onClick={addAccount} className="px-3 py-1.5 rounded-full bg-orange-600 text-white text-xs font-bold">+</button>
            </div>
          </div>
        </div>
      )}

      {showStudy && selectedId && (
        <InfStyleStudyModal
          influencerId={selectedId}
          onClose={() => setShowStudy(false)}
          onApplied={() => { onRefresh(); setShowStudy(false); }}
        />
      )}
    </div>
  );
};

export default InfPersonasPanel;
