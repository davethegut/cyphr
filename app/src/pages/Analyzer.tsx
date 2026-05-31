import { DissectionEditor } from '../components/DissectionEditor';
import { PipelineTimeline } from '../components/PipelineTimeline';
import { ScenarioPicker } from '../components/ScenarioPicker';
import { VerdictReport } from '../components/VerdictReport';
import { useIdlePlaceholder } from '../hooks/useIdlePlaceholder';
import { useAnalysis } from '../hooks/useAnalysis';
import type { AnalysisMode } from '../lib/analyzeClient';

interface AnalyzerProps {
  mode: AnalysisMode;
  onDeploy: () => void;
}

export function Analyzer({ mode, onDeploy }: AnalyzerProps) {
  const {
    command,
    setCommand,
    steps,
    verdict,
    scanning,
    quip,
    consoleReply,
    error,
    scenarioId,
    analyze,
    runScenario,
    reset,
  } = useAnalysis(mode);

  const idle = !command && !scanning && !verdict;
  const placeholder = useIdlePlaceholder(idle);

  const showDemoBanner = mode === 'demo';

  return (
    <div className="analyzer-page">
      {showDemoBanner && (
        <div className="demo-banner" role="status">
          Read-only demo — nothing leaves your browser.
        </div>
      )}

      {mode === 'demo' && (
        <ScenarioPicker
          selectedId={scenarioId}
          onSelect={(id) => void runScenario(id)}
          disabled={scanning}
        />
      )}

      <div className="analyzer-grid">
        <div className="analyzer-panel analyzer-panel--editor">
          <div className="panel-header">
            <span className="section-label"># command</span>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => {
                reset();
                setCommand('');
              }}
            >
              clear
            </button>
          </div>
          <DissectionEditor
            value={command}
            onChange={setCommand}
            dissection={verdict?.dissection ?? []}
            scanning={scanning}
            placeholder={placeholder || '$ paste a command…'}
          />
          <div className="analyzer-actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={scanning || !command.trim()}
              onClick={() => void analyze()}
            >
              <span className="prompt-prefix">$</span> analyze
            </button>
            {mode === 'live' && (
              <span className="hint-text">POST {import.meta.env.VITE_CYPHR_API ?? '/analyze'}</span>
            )}
          </div>
        </div>

        <div className="analyzer-panel analyzer-panel--results">
          <span className="section-label"># pipeline</span>
          <PipelineTimeline steps={steps} />

          {error && <p className="error-text">{error}</p>}
          {consoleReply && (
            <pre className="console-reply" aria-live="polite">
              {consoleReply}
            </pre>
          )}
          {quip && !verdict && (
            <div className="quip-card">
              <p>{quip}</p>
            </div>
          )}
          {verdict && (
            <VerdictReport verdict={verdict} command={command} quip={quip} />
          )}
        </div>
      </div>

      <div className="deploy-cta">
        <button type="button" className="btn btn--ghost" onClick={onDeploy}>
          <span className="prompt-prefix">$</span> deploy your own instance
        </button>
      </div>
    </div>
  );
}
