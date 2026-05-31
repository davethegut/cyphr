import { useEffect, useState } from 'react';
import { DEMO_SCENARIOS } from '../demo/scenarios';
import { Caret } from '../components/Caret';
import { DissectionEditor } from '../components/DissectionEditor';
import { VerdictBadge } from '../components/VerdictBadge';
import type { VerdictLabel } from '../types';

interface LandingProps {
  onTryAnalyzer: () => void;
  onDeploy: () => void;
}

type HeroPhase = 'typing' | 'scan' | 'annotate' | 'verdict' | 'hold';

const HERO_SCENARIO = DEMO_SCENARIOS[0];

export function Landing({ onTryAnalyzer, onDeploy }: LandingProps) {
  const [phase, setPhase] = useState<HeroPhase>('typing');
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<VerdictLabel | null>(null);
  const full = HERO_SCENARIO.command;

  useEffect(() => {
    if (phase === 'typing') {
      if (typed.length < full.length) {
        const t = setTimeout(() => setTyped(full.slice(0, typed.length + 2)), 28);
        return () => clearTimeout(t);
      }
      setPhase('scan');
      return;
    }
    if (phase === 'scan') {
      const t = setTimeout(() => setPhase('annotate'), 1400);
      return () => clearTimeout(t);
    }
    if (phase === 'annotate') {
      const t = setTimeout(() => {
        setVerdict(HERO_SCENARIO.verdict.verdict);
        setPhase('verdict');
      }, 900);
      return () => clearTimeout(t);
    }
    if (phase === 'verdict') {
      const t = setTimeout(() => setPhase('hold'), 600);
      return () => clearTimeout(t);
    }
    if (phase === 'hold') {
      const t = setTimeout(() => {
        setTyped('');
        setVerdict(null);
        setPhase('typing');
      }, 3200);
      return () => clearTimeout(t);
    }
  }, [phase, typed, full]);

  const dissection =
    phase === 'annotate' || phase === 'verdict' || phase === 'hold'
      ? HERO_SCENARIO.verdict.dissection
      : [];

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero__copy">
          <h1 className="hero__title">Cyphr</h1>
          <p className="hero__tagline">Decipher any command — before you run it.</p>
          <p className="hero__lede">
            An X-ray for shell one-liners. Paste a suspicious command and get an agentic verdict —
            token by token.
          </p>
          <div className="hero__cta">
            <button type="button" className="btn btn--primary" onClick={onTryAnalyzer}>
              <span className="prompt-prefix">$</span> open analyzer
            </button>
            <button type="button" className="btn btn--ghost" onClick={onDeploy}>
              <span className="prompt-prefix">$</span> deploy your own instance
            </button>
          </div>
        </div>
        <div className="hero__demo">
          <DissectionEditor
            value={typed}
            onChange={() => {}}
            readOnly
            scanning={phase === 'scan'}
            dissection={dissection}
            lineNumbers
          />
          <div className="hero__verdict-row">
            {verdict && <VerdictBadge verdict={verdict} large />}
            <Caret verdict={verdict} />
          </div>
        </div>
      </section>

      <section className="section-block">
        <h2 className="section-label"># how it works</h2>
        <div className="steps-row">
          <div className="step-card">
            <span className="step-card__badge">01.</span>
            <h3>Paste</h3>
            <p>Drop a PowerShell one-liner, bash pipeline, or certutil invocation into the editor.</p>
          </div>
          <div className="step-card">
            <span className="step-card__badge">02.</span>
            <h3>Dissect</h3>
            <p>Token-level highlights expose obfuscation, LOLBins, and network indicators in context.</p>
          </div>
          <div className="step-card">
            <span className="step-card__badge">03.</span>
            <h3>Verdict</h3>
            <p>Confidence, MITRE mappings, IOCs, hunt hits, and actionable recommendations.</p>
          </div>
        </div>
      </section>

      <section className="thesis-band">
        <h2 className="section-label"># powered by a single Elastic Workflow</h2>
        <p>
          Cyphr is a thin shell. One Elastic Workflow classifies the command, hunts with ES|QL for
          prior sightings, and synthesizes the verdict — classify, hunt, return. No sprawling
          microservices: orchestration, intelligence, and explainability in one pipeline you can
          fork for your SOC.
        </p>
        <button type="button" className="btn btn--primary" onClick={onDeploy}>
          <span className="prompt-prefix">$</span> deploy your own instance
        </button>
      </section>
    </div>
  );
}
