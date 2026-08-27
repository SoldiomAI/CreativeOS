import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { ProductionTool } from '../../services/influencers/types';
import { PRODUCTION_TOOLS } from '../../services/production/tools';
import { orchestratorStepLabel } from '../../services/production/orchestrator';
import type { OrchestratorStepResult } from '../../services/influencers/types';

interface InfToolRegistryPanelProps {
  orchestratorLog?: OrchestratorStepResult[];
  compact?: boolean;
}

const InfToolRegistryPanel: React.FC<InfToolRegistryPanelProps> = ({ orchestratorLog, compact = false }) => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  const [expanded, setExpanded] = useState(!compact);

  const tools = [...PRODUCTION_TOOLS].sort((a, b) => a.pipelineOrder - b.pipelineOrder);

  const stepStatus = (toolId: string): OrchestratorStepResult | undefined =>
    orchestratorLog?.find((s) => s.toolId === toolId);

  return (
    <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-4">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex justify-between items-center text-left"
      >
        <h3 className="text-white font-bold text-sm">{t('tools.registry')}</h3>
        <span className="text-gray-500 text-xs">{expanded ? '▾' : '▸'}</span>
      </button>

      {expanded && (
        <div className="mt-3 space-y-2">
          {orchestratorLog && orchestratorLog.length > 0 && (
            <div className="mb-3 space-y-1">
              <p className="text-gray-500 text-[10px] uppercase">{t('tools.lastRun')}</p>
              {orchestratorLog.map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px]">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                    s.status === 'done' ? 'bg-emerald-500' : s.status === 'stub' ? 'bg-amber-500' : 'bg-gray-600'
                  }`} />
                  <span className="text-gray-400">{orchestratorStepLabel(s.step, isAr)}</span>
                  <span className="text-gray-600">· {s.toolId}</span>
                </div>
              ))}
            </div>
          )}

          {(compact ? tools.slice(0, 4) : tools).map((tool: ProductionTool) => {
            const ran = stepStatus(tool.id);
            return (
              <div key={tool.id} className="bg-gray-950/60 rounded-lg p-2 text-[11px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-orange-400 font-mono">{tool.id}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                    tool.kind === 'cli' ? 'bg-blue-900/40 text-blue-300' : 'bg-purple-900/40 text-purple-300'
                  }`}>{tool.kind.toUpperCase()}</span>
                  <span className="text-gray-600">#{tool.pipelineOrder}</span>
                  {ran && (
                    <span className="text-gray-500">{ran.status}</span>
                  )}
                </div>
                <p className="text-gray-400 mt-1">{tool.purpose}</p>
                {!compact && (
                  <p className="text-gray-600 mt-1">{tool.limits.slice(0, 2).join(' · ')}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default InfToolRegistryPanel;
