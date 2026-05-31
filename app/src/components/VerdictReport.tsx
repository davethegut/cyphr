import type { AnalysisVerdict } from '../types';
import { Caret } from './Caret';
import { ConfidenceMeter } from './ConfidenceMeter';
import { VerdictBadge } from './VerdictBadge';

interface VerdictReportProps {
  verdict: AnalysisVerdict;
  command: string;
  quip?: string | null;
}

export function VerdictReport({ verdict, command, quip }: VerdictReportProps) {
  return (
    <article className="verdict-report">
      <header className="verdict-report__header">
        <VerdictBadge verdict={verdict.verdict} large />
        <Caret verdict={verdict.verdict} quip={quip} />
      </header>
      <p className="verdict-report__summary">{verdict.summary}</p>
      <ConfidenceMeter value={verdict.confidence} />

      {verdict.mitre.length > 0 && (
        <section className="verdict-section">
          <h3># mitre att&ck</h3>
          <div className="mitre-chips">
            {verdict.mitre.map((m) => (
              <span key={m.id} className="mitre-chip" title={m.tactic}>
                {m.id} — {m.technique}
              </span>
            ))}
          </div>
        </section>
      )}

      {verdict.iocs.length > 0 && (
        <section className="verdict-section">
          <h3># iocs</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>type</th>
                <th>value</th>
                <th>note</th>
              </tr>
            </thead>
            <tbody>
              {verdict.iocs.map((ioc) => (
                <tr key={`${ioc.type}-${ioc.value}`}>
                  <td>{ioc.type}</td>
                  <td className="mono">{ioc.value}</td>
                  <td>{ioc.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {verdict.priorSightings.length > 0 && (
        <section className="verdict-section">
          <h3># prior sightings</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>host</th>
                <th>timestamp</th>
                <th>command</th>
              </tr>
            </thead>
            <tbody>
              {verdict.priorSightings.map((s, i) => (
                <tr key={`${s.host}-${i}`}>
                  <td className="mono">{s.host}</td>
                  <td>{s.timestamp}</td>
                  <td className="mono truncate">{s.commandLine}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="verdict-section">
        <h3># dissection</h3>
        <ul className="dissection-list">
          {verdict.dissection.map((d) => (
            <li key={`${d.start}-${d.end}`} className={`dissection-list__item dissection-list__item--${d.severity}`}>
              <code>{command.slice(d.start, d.end)}</code>
              <span>{d.note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="verdict-section">
        <h3># recommendations</h3>
        <ul className="recommendations">
          {verdict.recommendations.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
