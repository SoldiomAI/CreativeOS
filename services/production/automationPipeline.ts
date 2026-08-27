/** @deprecated — use productionPipeline.ts */
export {
  startProductionLine,
  runAutomationPipeline,
  approveReview,
  scheduleProductionTask,
  publishProductionTask,
  exportProductionTask,
  pipelineStageLabel,
  type StartProductionParams as RunPipelineParams,
  type ProductionLineResult as RunPipelineResult,
} from './productionPipeline';
