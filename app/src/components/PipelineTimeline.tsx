import type { PipelineStep } from '../types';

interface PipelineTimelineProps {
  steps: PipelineStep[];
}

function formatStep(step: PipelineStep): string {
  const status =
    step.status === 'running'
      ? 'running…'
      : step.status === 'done'
        ? step.detail ?? 'ok'
        : step.status === 'failed'
          ? 'failed'
          : 'pending';
  const timing =
    step.status === 'done' && step.durationMs
      ? ` ${(step.durationMs / 1000).toFixed(1)}s`
      : '';
  return `[${step.name}] ${status}${timing}`;
}

export function PipelineTimeline({ steps }: PipelineTimelineProps) {
  return (
    <div className="pipeline-timeline" aria-label="Analysis pipeline">
      {steps.map((step) => (
        <div
          key={step.name}
          className={`pipeline-line pipeline-line--${step.status}`}
        >
          <span className="pipeline-line__text">{formatStep(step)}</span>
        </div>
      ))}
    </div>
  );
}
