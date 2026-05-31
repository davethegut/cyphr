import { capConfidence } from '../utils/dissection';

interface ConfidenceMeterProps {
  value: number;
}

export function ConfidenceMeter({ value }: ConfidenceMeterProps) {
  const capped = capConfidence(value);
  const pct = Math.round(capped * 1000) / 10;

  return (
    <div className="confidence-meter" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={98.7}>
      <div className="confidence-meter__label">
        <span>confidence</span>
        <span className="confidence-meter__value">{pct}%</span>
      </div>
      <div className="confidence-meter__track">
        <div className="confidence-meter__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
