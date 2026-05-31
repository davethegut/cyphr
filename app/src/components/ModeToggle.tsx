import type { AnalysisMode } from '../lib/analyzeClient';

interface ModeToggleProps {
  mode: AnalysisMode;
  onChange: (mode: AnalysisMode) => void;
}

export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div className="mode-toggle" role="group" aria-label="Analysis mode">
      <button
        type="button"
        className={mode === 'demo' ? 'mode-toggle__btn is-active' : 'mode-toggle__btn'}
        onClick={() => onChange('demo')}
      >
        demo
      </button>
      <button
        type="button"
        className={mode === 'live' ? 'mode-toggle__btn is-active' : 'mode-toggle__btn'}
        onClick={() => onChange('live')}
      >
        live
      </button>
    </div>
  );
}
