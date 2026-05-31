import type { VerdictLabel } from '../types';
import './Caret.css';

interface CaretProps {
  verdict?: VerdictLabel | null;
  quip?: string | null;
  className?: string;
}

export function Caret({ verdict, quip, className = '' }: CaretProps) {
  const state = verdict ?? 'idle';
  return (
    <div className={`caret-wrap ${className}`} aria-hidden={!quip}>
      <span className={`caret-glyph caret--${state}`} title="Caret">
        ▮
      </span>
      {quip ? <p className="caret-quip">{quip}</p> : null}
    </div>
  );
}
