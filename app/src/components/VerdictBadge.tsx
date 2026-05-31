import type { VerdictLabel } from '../types';

interface VerdictBadgeProps {
  verdict: VerdictLabel;
  large?: boolean;
}

export function VerdictBadge({ verdict, large }: VerdictBadgeProps) {
  return (
    <span className={`verdict-badge verdict-badge--${verdict} ${large ? 'verdict-badge--lg' : ''}`}>
      {verdict}
    </span>
  );
}
