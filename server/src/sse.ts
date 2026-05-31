import type { Response } from 'express';
import type { SseEvent } from './types.js';

export function initSse(res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

export function writeSse(res: Response, event: SseEvent): void {
  const eventName =
    event.type === 'step'
      ? 'step'
      : event.type === 'verdict'
        ? 'verdict'
        : event.type === 'done'
          ? 'done'
          : 'error';
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export function endSse(res: Response): void {
  res.end();
}
