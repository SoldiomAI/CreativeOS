import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { GrowthPlaybook } from '../../services/influencers/types';

interface InfPlaybookPanelProps {
  playbook: GrowthPlaybook;
  compact?: boolean;
}

const InfPlaybookPanel: React.FC<InfPlaybookPanelProps> = ({ playbook, compact = false }) => {
  const { t } = useI18n();
  const [weekTab, setWeekTab] = useState(0);

  const week = playbook.fourWeekPlan[weekTab];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-orange-400 text-xs font-mono uppercase">{t('playbook.label')}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full ${
          playbook.status === 'complete' ? 'bg-emerald-900/40 text-emerald-400' : 'bg-red-900/40 text-red-400'
        }`}>{playbook.status}</span>
        {playbook.appliedAt && (
          <span className="text-emerald-500 text-[10px]">{t('playbook.applied')}</span>
        )}
      </div>

      {playbook.referenceHandle && (
        <p className="text-gray-500 text-xs" dir="ltr">@{playbook.referenceHandle}</p>
      )}
      <p className="text-gray-400 text-xs truncate" dir="ltr">{playbook.sourceUrl}</p>

      <div className="grid sm:grid-cols-2 gap-2 text-xs">
        <div className="bg-gray-950/60 rounded-lg p-2">
          <p className="text-gray-500 mb-1">{t('study.cadence')}</p>
          <p className="text-white">{playbook.postingCadence}</p>
        </div>
        <div className="bg-gray-950/60 rounded-lg p-2">
          <p className="text-gray-500 mb-1">{t('playbook.bestTimes')}</p>
          <p className="text-white">{playbook.bestTimes.join(' · ') || '—'}</p>
        </div>
      </div>

      {!compact && (
        <>
          <div className="bg-gray-950/60 rounded-lg p-3 text-xs">
            <p className="text-gray-500 mb-2">{t('playbook.hashtags')}</p>
            <div className="space-y-1.5">
              <p><span className="text-orange-400">{t('playbook.core')}:</span> <span className="text-gray-300">{playbook.hashtagSets.core.join(' ')}</span></p>
              <p><span className="text-orange-400">{t('playbook.rotating')}:</span> <span className="text-gray-300">{playbook.hashtagSets.rotating.join(' ')}</span></p>
              <p><span className="text-orange-400">{t('playbook.niche')}:</span> <span className="text-gray-300">{playbook.hashtagSets.niche.join(' ')}</span></p>
            </div>
          </div>

          <div className="bg-gray-950/60 rounded-lg p-3 text-xs">
            <p className="text-gray-500 mb-2">{t('playbook.formats')}</p>
            <div className="grid grid-cols-2 gap-1 text-gray-300">
              <span>Reel {playbook.formatMixDetail.reel}</span>
              <span>Carousel {playbook.formatMixDetail.carousel}</span>
              <span>YT Short {playbook.formatMixDetail.youtubeShort}</span>
              <span>YT Long {playbook.formatMixDetail.youtubeLong}</span>
            </div>
          </div>

          <div className="text-xs space-y-1">
            <p className="text-gray-500">{t('study.hooks')}: <span className="text-gray-300">{playbook.hooks.slice(0, 4).join(' · ')}</span></p>
            <p className="text-gray-500">{t('playbook.series')}: <span className="text-gray-300">{playbook.seriesPatterns.join(' · ')}</span></p>
            {playbook.platform === 'youtube' && (
              <>
                <p className="text-gray-500">{t('playbook.titles')}: <span className="text-gray-300">{playbook.titlePatterns.join(' · ')}</span></p>
                <p className="text-gray-500">{t('playbook.thumbnails')}: <span className="text-gray-300">{playbook.thumbnailPatterns.join(' · ')}</span></p>
              </>
            )}
          </div>

          {playbook.successModel && (
            <div className="bg-gray-950/60 rounded-lg p-3 text-xs">
              <p className="text-gray-500 mb-1">{t('success.label')}</p>
              <p className="text-white text-sm leading-relaxed">{playbook.successModel.whyAccountGrew}</p>
              <p className="text-gray-600 text-[10px] mt-2">{playbook.successModel.disclaimer}</p>
              {playbook.successModel.signals.slice(0, 4).map((s, i) => (
                <p key={i} className="text-gray-400 mt-1">
                  <span className="text-orange-400">{s.type}</span>: {s.value}
                  {s.publicMetricHint && <span className="text-gray-600"> ({s.publicMetricHint})</span>}
                </p>
              ))}
            </div>
          )}

          {playbook.nextViralitySteps && playbook.nextViralitySteps.length > 0 && (
            <div className="bg-amber-950/20 border border-amber-900/30 rounded-lg p-3 text-xs">
              <p className="text-amber-400 mb-2">{t('virality.label')}</p>
              {playbook.nextViralitySteps.map((v, i) => (
                <div key={i} className="border-t border-amber-900/20 pt-2 mt-2 first:border-0 first:pt-0 first:mt-0">
                  <p className="text-white font-medium">{v.format} · {v.hook}</p>
                  <p className="text-gray-400">{v.topicAngle}</p>
                  <p className="text-gray-600 text-[10px]">{v.rationale}</p>
                  <p className="text-amber-600/80 text-[10px]">{t('virality.disclaimer')}</p>
                </div>
              ))}
            </div>
          )}

          {playbook.fourWeekPlan.length > 0 && (
            <div className="bg-gray-950/60 rounded-lg p-3">
              <p className="text-gray-500 text-xs mb-2">{t('playbook.fourWeek')}</p>
              <div className="flex gap-1 mb-2 flex-wrap">
                {playbook.fourWeekPlan.map((w, i) => (
                  <button
                    key={w.week}
                    onClick={() => setWeekTab(i)}
                    className={`px-2 py-0.5 rounded-full text-[10px] border ${
                      weekTab === i ? 'border-orange-600 text-orange-300 bg-orange-900/20' : 'border-gray-700 text-gray-500'
                    }`}
                  >
                    {t('playbook.week')} {w.week}
                  </button>
                ))}
              </div>
              {week && (
                <div className="space-y-1.5">
                  <p className="text-orange-300 text-xs font-semibold">{week.theme}</p>
                  {week.posts.map((post, i) => (
                    <div key={i} className="text-[11px] text-gray-400 border-t border-gray-800 pt-1">
                      <span className="text-gray-500">{post.day}</span> · {post.format} · {post.topic}
                      <span className="block text-gray-500">{post.hook}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2 text-[10px] text-emerald-400/90">
            {playbook.organicRules.slice(0, 3).join(' · ')}
          </div>
        </>
      )}
    </div>
  );
};

export default InfPlaybookPanel;
