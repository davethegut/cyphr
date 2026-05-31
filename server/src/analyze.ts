import type { Request, Response } from 'express';
import type { ServerConfig, LiveConfigError } from './config.js';
import { validateLiveConfig } from './config.js';
import { KibanaClient, KibanaRequestError, pollWorkflowExecution } from './kibana.js';
import {
  buildPipelineSteps,
  extractVerdictFromExecution,
  pipelineStepsChanged,
} from './workflow-mapper.js';
import { endSse, initSse, writeSse } from './sse.js';
import type { PipelineStep } from './types.js';
import { streamMockAnalysis } from './mock.js';

interface AnalyzeBody {
  command?: unknown;
}

export async function handleAnalyze(req: Request, res: Response, config: ServerConfig): Promise<void> {
  const command = parseCommand(req.body as AnalyzeBody);
  if (!command) {
    res.status(400).json({
      error: 'Invalid request body',
      message: 'POST /analyze expects JSON: { "command": "<script or shell command>" }',
    });
    return;
  }

  if (config.mockMode) {
    await streamMockAnalysis(res);
    return;
  }

  const configError = validateLiveConfig(config);
  if (configError) {
    sendConfigError(res, configError);
    return;
  }

  const workflowId = config.cyphrWorkflowId as string;
  const client = new KibanaClient(config);
  const abort = new AbortController();

  req.on('close', () => {
    if (!res.writableEnded) {
      abort.abort();
    }
  });

  initSse(res);

  let lastSteps: PipelineStep[] = [];

  try {
    const executionId = await client.runWorkflow(workflowId, command);

    const execution = await pollWorkflowExecution(
      client,
      executionId,
      (snapshot) => {
        const steps = buildPipelineSteps(snapshot);
        if (pipelineStepsChanged(lastSteps, steps)) {
          for (const step of steps) {
            writeSse(res, { type: 'step', step });
          }
          lastSteps = steps;
        }
      },
      abort.signal,
    );

    if (execution.status === 'failed' || execution.status === 'cancelled' || execution.status === 'timed_out') {
      const msg =
        execution.error?.message ??
        `Workflow execution ended with status "${execution.status}"`;
      writeSse(res, { type: 'error', message: msg });
      endSse(res);
      return;
    }

    const finalSteps = buildPipelineSteps(execution);
    if (pipelineStepsChanged(lastSteps, finalSteps)) {
      for (const step of finalSteps) {
        writeSse(res, { type: 'step', step });
      }
    }

    const verdict = extractVerdictFromExecution(execution);
    writeSse(res, { type: 'verdict', verdict });
    writeSse(res, { type: 'done' });
    endSse(res);
  } catch (err) {
    if (res.writableEnded) return;

    const message =
      err instanceof KibanaRequestError
        ? formatKibanaError(err)
        : err instanceof Error
          ? err.message
          : 'Analysis failed';

    writeSse(res, { type: 'error', message });
    endSse(res);
  }
}

function parseCommand(body: AnalyzeBody): string | null {
  if (!body || typeof body.command !== 'string') {
    return null;
  }
  const trimmed = body.command.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sendConfigError(res: Response, error: LiveConfigError): void {
  res.status(error.status).json({ error: 'Configuration error', message: error.message });
}

function formatKibanaError(err: KibanaRequestError): string {
  if (isRecord(err.body) && typeof err.body.message === 'string') {
    return `${err.message}: ${err.body.message}`;
  }
  return err.message;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
