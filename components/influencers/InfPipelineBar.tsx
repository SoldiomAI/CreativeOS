import React from 'react';
import { useI18n } from '../../i18n';
import type { PipelineJob } from '../../services/influencers/types';
import { PIPELINE_STAGES } from '../../services/influencers/pipeline';
import { pipelineStageLabel } from '../../services/production/automationPipeline';

interface InfPipelineBarProps {
  job: PipelineJob | null;
}

const InfPipelineBar: React.FC<InfPipelineBarProps> = ({ job }) => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  if (!job) return null;

  const stageIndex = (s: string) => PIPELINE_STAGES.indexOf(s as typeof PIPELINE_STAGES[number]);
  const current = stageIndex(job.stage);

  return (
    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-3 shrink-0">
      <p className="text-gray-500 text-xs mb-2">{t('pipeline.title')}</p>
      <div className="flex gap-1 overflow-x-auto">
        {PIPELINE_STAGES.map((stage, i) => {
          const done = job.stage === 'done' || (current >= 0 && i < current) || job.stage === stage;
          const active = job.stage === stage;
          return (
            <div
              key={stage}
              className={`flex-1 min-w-[60px] text-center py-1.5 rounded-lg text-[10px] font-medium transition ${
                active
                  ? 'bg-orange-600 text-white'
                  : done
                    ? 'bg-orange-900/30 text-orange-400'
                    : 'bg-gray-800 text-gray-600'
              }`}
            >
              {pipelineStageLabel(stage, isAr)}
            </div>
          );
        })}
      </div>
      {job.error && <p className="text-red-400 text-xs mt-2">{job.error}</p>}
    </div>
  );
};

export default InfPipelineBar;
