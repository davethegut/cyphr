import type {
  AnalysisVerdict,
  PipelineStatus,
  PipelineStep,
  VerdictLabel,
} from './types.js';
import type { WorkflowExecution, WorkflowStepExecution } from './kibana.js';

/** Logical pipeline stages shown in the Cyphr UI. */
export const LOGICAL_STAGES = ['classify', 'hunt', 'verdict'] as const;
export type LogicalStage = (typeof LOGICAL_STAGES)[number];

const STAGE_STEP_PATTERNS: ReadonlyArray<{ stage: LogicalStage; pattern: RegExp }> = [
  { stage: 'classify', pattern: /classify/i },
  { stage: 'hunt', pattern: /hunt/i },
  { stage: 'verdict', pattern: /compose_verdict|verdict/i },
];

const VERDICT_STEP_ID = 'compose_verdict';

export function workflowStepIdToStage(stepId: string): LogicalStage | null {
  for (const { stage, pattern } of STAGE_STEP_PATTERNS) {
    if (pattern.test(stepId)) {
      return stage;
    }
  }
  return null;
}

function mapExecutionStatus(status: WorkflowStepExecution['status']): PipelineStatus {
  switch (status) {
    case 'running':
      return 'running';
    case 'completed':
      return 'done';
    case 'failed':
    case 'cancelled':
    case 'timed_out':
    case 'skipped':
      return 'failed';
    default:
      return 'pending';
  }
}

function aggregateStageStatus(statuses: PipelineStatus[]): PipelineStatus {
  if (statuses.some((s) => s === 'failed')) return 'failed';
  if (statuses.some((s) => s === 'running')) return 'running';
  if (statuses.length > 0 && statuses.every((s) => s === 'done')) return 'done';
  if (statuses.some((s) => s === 'done')) return 'running';
  return 'pending';
}

function stepDetail(step: WorkflowStepExecution): string | undefined {
  if (step.error?.message) {
    return step.error.message;
  }
  const output = step.output;
  if (output && typeof output === 'object' && 'message' in output) {
    const message = (output as { message: unknown }).message;
    if (typeof message === 'string' && message.length > 0) {
      return message.length > 120 ? `${message.slice(0, 117)}…` : message;
    }
  }
  if (step.stepType) {
    return step.stepType;
  }
  return undefined;
}

function maxDuration(steps: WorkflowStepExecution[]): number | undefined {
  const times = steps
    .map((s) => s.executionTimeMs)
    .filter((t): t is number => typeof t === 'number');
  return times.length > 0 ? Math.max(...times) : undefined;
}

export function buildPipelineSteps(execution: WorkflowExecution): PipelineStep[] {
  const byStage = new Map<LogicalStage, WorkflowStepExecution[]>();

  for (const step of execution.stepExecutions) {
    const stage = workflowStepIdToStage(step.stepId);
    if (!stage) continue;
    const list = byStage.get(stage) ?? [];
    list.push(step);
    byStage.set(stage, list);
  }

  return LOGICAL_STAGES.map((name) => {
    const steps = byStage.get(name) ?? [];
    if (steps.length === 0) {
      return { name, status: 'pending' as PipelineStatus };
    }

    const statuses = steps.map((s) => mapExecutionStatus(s.status));
    const status = aggregateStageStatus(statuses);
    const detail = steps.map(stepDetail).find((d) => d !== undefined);
    const durationMs = maxDuration(steps);

    return {
      name,
      status,
      ...(detail !== undefined ? { detail } : {}),
      ...(durationMs !== undefined ? { durationMs } : {}),
    };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isVerdictLabel(value: unknown): value is VerdictLabel {
  return value === 'benign' || value === 'suspicious' || value === 'malicious';
}

export function extractVerdictFromExecution(execution: WorkflowExecution): AnalysisVerdict {
  const verdictStep =
    execution.stepExecutions.find((s) => s.stepId === VERDICT_STEP_ID) ??
    execution.stepExecutions.find((s) => workflowStepIdToStage(s.stepId) === 'verdict');

  if (!verdictStep?.output) {
    throw new Error(
      `Workflow finished but no verdict found (expected step "${VERDICT_STEP_ID}" with structured_output)`,
    );
  }

  const parsed = parseVerdictOutput(verdictStep.output);
  if (!parsed) {
    throw new Error('compose_verdict step output could not be parsed as AnalysisVerdict');
  }
  return parsed;
}

export function parseVerdictOutput(output: unknown): AnalysisVerdict | null {
  let candidate: unknown = output;

  if (isRecord(output) && 'structured_output' in output) {
    candidate = output.structured_output;
  }

  if (typeof candidate === 'string') {
    try {
      candidate = JSON.parse(candidate) as unknown;
    } catch {
      return null;
    }
  }

  if (!isRecord(candidate)) {
    return null;
  }

  if (!isVerdictLabel(candidate.verdict) || typeof candidate.summary !== 'string') {
    return null;
  }

  return {
    verdict: candidate.verdict,
    confidence: typeof candidate.confidence === 'number' ? candidate.confidence : 0,
    summary: candidate.summary,
    language: typeof candidate.language === 'string' ? candidate.language : 'unknown',
    mitre: Array.isArray(candidate.mitre) ? (candidate.mitre as AnalysisVerdict['mitre']) : [],
    iocs: Array.isArray(candidate.iocs) ? (candidate.iocs as AnalysisVerdict['iocs']) : [],
    priorSightings: Array.isArray(candidate.priorSightings)
      ? (candidate.priorSightings as AnalysisVerdict['priorSightings'])
      : [],
    recommendations: Array.isArray(candidate.recommendations)
      ? (candidate.recommendations as string[])
      : [],
    dissection: Array.isArray(candidate.dissection)
      ? (candidate.dissection as AnalysisVerdict['dissection'])
      : [],
  };
}

export function pipelineStepsChanged(
  previous: PipelineStep[],
  next: PipelineStep[],
): boolean {
  if (previous.length !== next.length) return true;
  return next.some((step, i) => {
    const prev = previous[i];
    return (
      step.name !== prev?.name ||
      step.status !== prev?.status ||
      step.detail !== prev?.detail ||
      step.durationMs !== prev?.durationMs
    );
  });
}
