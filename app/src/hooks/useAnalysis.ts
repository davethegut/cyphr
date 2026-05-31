import { useCallback, useState } from 'react';
import { DEMO_SCENARIOS, getScenario } from '../demo/scenarios';
import { initialPipelineSteps, runDemo, runLive, type AnalysisMode } from '../lib/analyzeClient';
import { matchConsoleVerb, matchSpicyCommand } from '../utils/easterEggs';
import type { AnalysisVerdict, PipelineStep } from '../types';

export function useAnalysis(mode: AnalysisMode) {
  const [command, setCommand] = useState('');
  const [steps, setSteps] = useState<PipelineStep[]>(initialPipelineSteps);
  const [verdict, setVerdict] = useState<AnalysisVerdict | null>(null);
  const [scanning, setScanning] = useState(false);
  const [quip, setQuip] = useState<string | null>(null);
  const [consoleReply, setConsoleReply] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scenarioId, setScenarioId] = useState<string | null>(null);

  const reset = useCallback(() => {
    setSteps(initialPipelineSteps());
    setVerdict(null);
    setQuip(null);
    setConsoleReply(null);
    setError(null);
    setScanning(false);
  }, []);

  const updateStep = useCallback((incoming: PipelineStep) => {
    setSteps((prev) =>
      prev.map((s) => (s.name === incoming.name ? { ...s, ...incoming } : s)),
    );
  }, []);

  const analyze = useCallback(
    async (inputCommand?: string, forcedScenarioId?: string) => {
      const cmd = (inputCommand ?? command).trim();
      if (!cmd) return;

      reset();
      setScanning(true);

      const spicy = matchSpicyCommand(cmd);
      if (spicy) {
        setQuip(spicy);
        setScanning(false);
        return;
      }

      const verb = matchConsoleVerb(cmd);
      if (verb) {
        setConsoleReply(verb);
        setScanning(false);
        return;
      }

      try {
        if (mode === 'demo') {
          const id =
            forcedScenarioId ??
            scenarioId ??
            DEMO_SCENARIOS.find((s) => s.command === cmd)?.id ??
            null;
          if (!id) {
            setError('Select a demo scenario or paste an exact scenario command.');
            setScanning(false);
            return;
          }
          await runDemo(id, {
            onStep: updateStep,
            onVerdict: (v) => {
              setVerdict(v);
              setCommand(getScenario(id)?.command ?? cmd);
            },
          });
        } else {
          await runLive(cmd, {
            onStep: updateStep,
            onVerdict: setVerdict,
            onError: setError,
          });
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Analysis failed');
      } finally {
        setScanning(false);
      }
    },
    [command, mode, reset, scenarioId, updateStep],
  );

  const loadScenario = useCallback((id: string) => {
    const scenario = getScenario(id);
    if (!scenario) return;
    setScenarioId(id);
    setCommand(scenario.command);
    reset();
  }, [reset]);

  const runScenario = useCallback(
    async (id: string) => {
      const scenario = getScenario(id);
      if (!scenario) return;
      loadScenario(id);
      await analyze(scenario.command, id);
    },
    [analyze, loadScenario],
  );

  return {
    command,
    setCommand,
    steps,
    verdict,
    scanning,
    quip,
    consoleReply,
    error,
    scenarioId,
    setScenarioId,
    analyze,
    loadScenario,
    runScenario,
    reset,
  };
}
