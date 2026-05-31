import { getScenario } from '../demo/scenarios';
import type { AnalysisVerdict, PipelineStep } from '../types';

export type AnalysisMode = 'demo' | 'live';

export interface AnalysisCallbacks {
  onStep: (step: PipelineStep) => void;
  onVerdict: (verdict: AnalysisVerdict) => void;
  onQuip?: (message: string) => void;
  onError?: (error: string) => void;
}

const API_URL = import.meta.env.VITE_CYPHR_API ?? '/analyze';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamDemoSteps(
  scenarioId: string,
  callbacks: AnalysisCallbacks,
): Promise<AnalysisVerdict> {
  const scenario = getScenario(scenarioId);
  if (!scenario) {
    throw new Error(`Unknown scenario: ${scenarioId}`);
  }

  const sightingCount = scenario.verdict.priorSightings.length;
  const huntDetail =
    sightingCount > 0
      ? `${sightingCount} prior sighting${sightingCount === 1 ? '' : 's'}`
      : 'no prior sightings';

  const steps: Array<{ name: string; running: string; done: string; durationMs: number }> = [
    { name: 'classify', running: 'running…', done: `ok ${scenario.verdict.language}`, durationMs: 820 },
    { name: 'hunt', running: 'querying ES|QL…', done: huntDetail, durationMs: 1240 },
    { name: 'verdict', running: 'synthesizing…', done: scenario.verdict.verdict, durationMs: 640 },
  ];

  for (const step of steps) {
    callbacks.onStep({ name: step.name, status: 'running', detail: step.running });
    await delay(step.durationMs * 0.55);
    callbacks.onStep({
      name: step.name,
      status: 'done',
      detail: step.done,
      durationMs: step.durationMs,
    });
    await delay(180);
  }

  callbacks.onVerdict(scenario.verdict);
  return scenario.verdict;
}

export async function runDemo(
  scenarioId: string,
  callbacks: AnalysisCallbacks,
): Promise<AnalysisVerdict> {
  return streamDemoSteps(scenarioId, callbacks);
}

export async function runLive(
  command: string,
  callbacks: AnalysisCallbacks,
): Promise<AnalysisVerdict> {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ command }),
  });

  if (!response.ok) {
    const msg = `Analysis failed (${response.status})`;
    callbacks.onError?.(msg);
    throw new Error(msg);
  }

  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let verdict: AnalysisVerdict | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as
            | { type: 'step'; step: PipelineStep }
            | { type: 'verdict'; verdict: AnalysisVerdict };
          if (parsed.type === 'step') {
            callbacks.onStep(parsed.step);
          } else if (parsed.type === 'verdict') {
            verdict = parsed.verdict;
            callbacks.onVerdict(parsed.verdict);
          }
        } catch {
          /* ignore malformed chunks */
        }
      }
    }

    if (!verdict) {
      throw new Error('Stream ended without verdict');
    }
    return verdict;
  }

  const json = (await response.json()) as {
    steps?: PipelineStep[];
    verdict: AnalysisVerdict;
  };
  for (const step of json.steps ?? []) {
    callbacks.onStep(step);
  }
  callbacks.onVerdict(json.verdict);
  return json.verdict;
}

export function initialPipelineSteps(): PipelineStep[] {
  return [
    { name: 'classify', status: 'pending' },
    { name: 'hunt', status: 'pending' },
    { name: 'verdict', status: 'pending' },
  ];
}
