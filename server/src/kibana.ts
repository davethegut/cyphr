import type { ServerConfig } from './config.js';

const KIBANA_HEADERS = {
  'kbn-xsrf': 'true',
  'x-elastic-internal-origin': 'kibana',
  'Content-Type': 'application/json',
} as const;

export type WorkflowExecutionStatus =
  | 'pending'
  | 'waiting'
  | 'waiting_for_input'
  | 'waiting_for_child'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'timed_out'
  | 'skipped';

export interface WorkflowStepExecution {
  id: string;
  stepId: string;
  stepType?: string;
  status: WorkflowExecutionStatus;
  startedAt: string;
  finishedAt?: string;
  executionTimeMs?: number;
  error?: { message?: string };
  output?: unknown;
  input?: unknown;
}

export interface WorkflowExecution {
  id: string;
  status: WorkflowExecutionStatus;
  stepExecutions: WorkflowStepExecution[];
  error?: { message?: string } | null;
}

const TERMINAL_STATUSES: ReadonlySet<WorkflowExecutionStatus> = new Set([
  'completed',
  'failed',
  'cancelled',
  'timed_out',
  'skipped',
]);

export function isTerminalStatus(status: WorkflowExecutionStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export class KibanaClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor(config: ServerConfig) {
    this.baseUrl = config.kibanaUrl;
    const apiKey = config.kibanaApiKey ?? '';
    this.authHeader = `ApiKey ${apiKey}`;
  }

  private headers(): Record<string, string> {
    return {
      ...KIBANA_HEADERS,
      Authorization: this.authHeader,
    };
  }

  async runWorkflow(workflowId: string, script: string): Promise<string> {
    const url = `${this.baseUrl}/api/workflows/${encodeURIComponent(workflowId)}/run`;
    const response = await fetch(url, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ inputs: { script } }),
    });

    if (!response.ok) {
      const body = await safeJson(response);
      throw new KibanaRequestError(
        `Workflow run failed (${response.status})`,
        response.status,
        body,
      );
    }

    const data = (await response.json()) as { workflowExecutionId?: string };
    if (!data.workflowExecutionId) {
      throw new KibanaRequestError('Workflow run response missing workflowExecutionId', 502);
    }
    return data.workflowExecutionId;
  }

  async getExecution(executionId: string): Promise<WorkflowExecution> {
    const url = `${this.baseUrl}/api/workflowExecutions/${encodeURIComponent(executionId)}`;
    const response = await fetch(url, { method: 'GET', headers: this.headers() });

    if (!response.ok) {
      const body = await safeJson(response);
      throw new KibanaRequestError(
        `Failed to fetch workflow execution (${response.status})`,
        response.status,
        body,
      );
    }

    return (await response.json()) as WorkflowExecution;
  }
}

export class KibanaRequestError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'KibanaRequestError';
    this.status = status;
    this.body = body;
  }
}

async function safeJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return await response.text();
  }
}

export const POLL_INTERVAL_MS = 500;
export const MAX_WAIT_MS = 5 * 60 * 1000;
export const READINESS_POLL_INTERVAL_MS = 100;
export const READINESS_TIMEOUT_MS = 5000;

export async function pollWorkflowExecution(
  client: KibanaClient,
  executionId: string,
  onExecution: (execution: WorkflowExecution) => void,
  signal?: AbortSignal,
): Promise<WorkflowExecution> {
  const deadline = Date.now() + MAX_WAIT_MS;
  let execution: WorkflowExecution | null = null;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      throw new Error('Client disconnected');
    }

    execution = await client.getExecution(executionId);
    onExecution(execution);

    if (isTerminalStatus(execution.status)) {
      break;
    }

    await sleep(POLL_INTERVAL_MS, signal);
  }

  if (!execution) {
    throw new Error('Workflow execution poll failed');
  }

  if (!isTerminalStatus(execution.status)) {
    throw new Error(`Workflow execution timed out after ${MAX_WAIT_MS / 1000}s (status: ${execution.status})`);
  }

  const readinessDeadline = Date.now() + READINESS_TIMEOUT_MS;
  while (
    execution.stepExecutions.length === 0 &&
    Date.now() < readinessDeadline &&
    !signal?.aborted
  ) {
    await sleep(READINESS_POLL_INTERVAL_MS, signal);
    execution = await client.getExecution(executionId);
    onExecution(execution);
  }

  return execution;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Client disconnected'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('Client disconnected'));
      },
      { once: true },
    );
  });
}
