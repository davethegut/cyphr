/** Mirrors cyphr/app/src/types.ts — keep in sync for API contract. */

export type VerdictLabel = 'benign' | 'suspicious' | 'malicious';

export type DissectionSeverity = 'info' | 'warn' | 'danger';

export type PipelineStatus = 'pending' | 'running' | 'done' | 'failed';

export interface MitreMapping {
  tactic: string;
  technique: string;
  id: string;
}

export interface IocEntry {
  type: string;
  value: string;
  note: string;
}

export interface PriorSighting {
  host: string;
  timestamp: string;
  commandLine: string;
}

export interface DissectionToken {
  token: string;
  start: number;
  end: number;
  note: string;
  severity: DissectionSeverity;
}

export interface AnalysisVerdict {
  verdict: VerdictLabel;
  confidence: number;
  summary: string;
  language: string;
  mitre: MitreMapping[];
  iocs: IocEntry[];
  priorSightings: PriorSighting[];
  recommendations: string[];
  dissection: DissectionToken[];
}

export interface PipelineStep {
  name: string;
  status: PipelineStatus;
  detail?: string;
  durationMs?: number;
}

export type SseStepEvent = { type: 'step'; step: PipelineStep };
export type SseVerdictEvent = { type: 'verdict'; verdict: AnalysisVerdict };
export type SseDoneEvent = { type: 'done' };
export type SseErrorEvent = { type: 'error'; message: string };

export type SseEvent = SseStepEvent | SseVerdictEvent | SseDoneEvent | SseErrorEvent;
