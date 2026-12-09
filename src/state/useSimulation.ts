import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { baselineScenario, changedItems } from '../engine/active';
import type { McResult } from '../engine/montecarlo';
import { simulate, type SimResult } from '../engine/simulate';
import { useActive } from './store';

export interface Simulation {
  result: SimResult | null;
  error: string | null;
  mc: McResult | null;
  progress: number | null;
  changes: string[];
  baseline: SimResult | null; // 有項目被關閉或啟用壓力測試時的比較基準
}

export function useSimulation(): Simulation {
  const scenario = useDeferredValue(useActive());
  const [mc, setMc] = useState<McResult | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!scenario.random.enabled) {
      setMc(null);
      setProgress(null);
      return;
    }
    setProgress(0);
    let worker: Worker | null = null;
    const timer = setTimeout(() => {
      worker = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event) => {
        if (event.data.type === 'progress') {
          setProgress(event.data.done);
        } else {
          setMc(event.data.result);
          setProgress(null);
        }
      };
      worker.postMessage(scenario);
    }, 400);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [scenario]);

  const override = scenario.random.enabled && scenario.basics.retireMode === 'cashflow' && mc ? mc.successAge : undefined;

  const { result, error } = useMemo(() => {
    try {
      return { result: simulate(scenario, override) as SimResult | null, error: null };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [scenario, override]);

  const changes = useMemo(() => changedItems(scenario), [scenario]);
  const baseline = useMemo(() => {
    if (changes.length === 0) return null;
    try {
      return simulate(baselineScenario(scenario));
    } catch {
      return null;
    }
  }, [scenario, changes.length]);

  return { result, error, mc: scenario.random.enabled ? mc : null, progress, changes, baseline };
}
