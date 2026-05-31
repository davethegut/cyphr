import { DEMO_SCENARIOS } from '../demo/scenarios';

interface ScenarioPickerProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  disabled?: boolean;
}

export function ScenarioPicker({ selectedId, onSelect, disabled }: ScenarioPickerProps) {
  return (
    <div className="scenario-picker">
      <span className="section-label"># scenarios</span>
      <div className="scenario-picker__grid">
        {DEMO_SCENARIOS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`scenario-card ${selectedId === s.id ? 'is-selected' : ''}`}
            onClick={() => onSelect(s.id)}
            disabled={disabled}
          >
            <span className="scenario-card__badge">
              {String(i + 1).padStart(2, '0')}.
            </span>
            <span className="scenario-card__title">{s.title}</span>
            <span className={`scenario-card__verdict scenario-card__verdict--${s.verdict.verdict}`}>
              {s.verdict.verdict}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
