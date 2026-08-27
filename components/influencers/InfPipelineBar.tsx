import React from 'react';
import { useI18n } from '../../i18n';
import type { PipelineJob } from '../../services/influencers/types';
import { JOB_STAGES, jobStageIndex, jobStageLabel } from '../../services/production/jobStages';

interface InfPipelineBarProps {
  job: PipelineJob | null;
}

const InfPipelineBar: React.FC<InfPipelineBarProps> = ({ job }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  if (!job) return null;

  const current = job.stage === 'failed' ? -1 : jobStageIndex(job.stage);

  return (
    <div className="bg-gray-900/70 border border-gray-800 rounded-xl p-3 shrink-0">
      <p className="text-gray-500 text-xs mb-2">{job.brief.slice(0, 60)}…</p>
      <div className="flex gap-0.5 overflow-x-auto">
        {JOB_STAGES.map((stage, i) => {
          const done = job.stage !== 'failed' && current >= 0 && i < current;
          const active = job.stage === stage;
          const failed = job.stage === 'failed' && job.stageHistory?.some((h) => h.stage === stage && h.status === 'failed');
          return (
            <div
              key={stage}
              className={`flex-1 min-w-[52px] text-center py-1.5 rounded text-[9px] font-medium ${
                failed ? 'bg-red-900/40 text-red-400'
                  : active ? 'bg-orange-600 text-white'
                  : done ? 'bg-orange-900/30 text-orange-400'
                  : 'bg-gray-800 text-gray-600'
              }`}
            >
              {jobStageLabel(stage, isAr)}
            </div>
          );
        })}
      </div>
      {job.error && <p className="text-red-400 text-xs mt-2">{job.error}</p>}
    </div>
  );
};

export default InfPipelineBar;
