import type { DissectionSeverity, DissectionToken } from '../types';

export function dissectionToken(
  command: string,
  substring: string,
  note: string,
  severity: DissectionSeverity,
): DissectionToken {
  const start = command.indexOf(substring);
  if (start < 0) {
    throw new Error(`Dissection token not found in command: "${substring}"`);
  }
  return {
    token: substring,
    start,
    end: start + substring.length,
    note,
    severity,
  };
}

export function capConfidence(value: number): number {
  return Math.min(value, 0.987);
}
