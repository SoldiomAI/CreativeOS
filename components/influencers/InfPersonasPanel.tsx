import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { InfluencerPersona, InfluencerPlatform } from '../../services/influencers/types';
import { createInfluencer } from '../../services/influencers/registry';
import Spinner from '../Spinner';

interface InfPersonasPanelProps {
  influencers: InfluencerPersona[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}

const InfPersonasPanel: React.FC<InfPersonasPanelProps> = ({
  influencers, selectedId, onSelect, onRefresh,
}) => {
  const { t } = useI18n();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', bio: '', visualVibe: '' });

  const selected = influencers.find((i) => i.id === selectedId);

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
            <input
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.name')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <textarea
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm h-20 focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.bio')}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
            <input
              className="w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-orange-500 focus:outline-none"
              placeholder={t('inf.registry.vibe')}
              value={form.visualVibe}
              onChange={(e) => setForm({ ...form, visualVibe: e.target.value })}
            />
            <button
              onClick={() => {
                if (!form.name.trim()) return;
                const p = createInfluencer({
                  ...form,
                  platforms: ['instagram'] as InfluencerPlatform[],
                });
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
            <button
              key={inf.id}
              onClick={() => onSelect(inf.id)}
              className={`w-full p-3 rounded-xl border transition text-right flex items-center gap-3 ${
                selectedId === inf.id
                  ? 'border-orange-600 bg-orange-900/10'
                  : 'border-gray-800 hover:border-gray-600'
              }`}
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                style={{ backgroundColor: inf.avatarColor }}
              >
                {inf.name.charAt(0)}
              </div>
              <div className="min-w-0 flex-grow">
                <p className="text-white font-semibold truncate">{inf.name}</p>
                <p className="text-gray-500 text-xs">{inf.platforms.join(' · ')}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                inf.status === 'active' ? 'bg-emerald-900/40 text-emerald-400' : 'bg-gray-800 text-gray-500'
              }`}>{inf.status}</span>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
          <h3 className="text-white font-bold text-lg">{selected.name}</h3>
          <p className="text-gray-400 text-sm mt-2 leading-relaxed">{selected.bio}</p>
          <p className="text-orange-400/70 text-xs mt-3">{selected.visualVibe}</p>
          <p className="text-gray-600 text-xs mt-1">{selected.dialect}</p>
          <div className="mt-4 space-y-2 text-sm">
            <p className="text-gray-400"><span className="text-orange-400">{t('inf.registry.hooks')}:</span> {selected.hooks.join(' · ')}</p>
            <p className="text-gray-400"><span className="text-emerald-400/80">DO:</span> {selected.dos.join(' · ')}</p>
            <p className="text-gray-400"><span className="text-red-400/80">DON'T:</span> {selected.donts.join(' · ')}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default InfPersonasPanel;
