import type { Scenario } from '../model/types';
import { compile, type Compiled } from './compile';
import { runPath } from './path';
import { pathSeed, Rng } from './rng';
import { findCashflowRetire, monthOfAge } from './simulate';

export interface Band {
  low: number[];
  mid: number[];
  high: number[];
}

export interface McResult {
  ages: number[];
  bands: Record<string, Band>;
  successRate: number;
  sweep: { age: number; success: number }[];
  successAge: number | null; // 成功率達標的最早退休年齡
  retireAge: number | null; // 這批路徑使用的退休年齡
  paths: number;
  bandLow: number;
  bandHigh: number;
  elapsedMs: number;
}

function quantile(sorted: Float64Array, q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

const SWEEP_MAX_PATHS = 500;
const PLATEAU = 0.001;

// 同一批亂數產生報酬表，帳戶的亂數抽法不受波動設定影響，改參數時路徑才可比較。
function fillFactors(c: Compiled, rng: Rng, out: Float64Array, offset: number) {
  const accounts = c.accounts;
  const A = accounts.length;
  for (let m = 0; m < c.months; m++) {
    const market = rng.normal();
    for (let i = 0; i < A; i++) {
      const account = accounts[i];
      const z = account.corr * market + Math.sqrt(1 - account.corr * account.corr) * rng.normal();
      out[offset + m * A + i] = Math.exp(account.drift[m] + account.sd[m] * z);
    }
  }
}

export function monteCarlo(s: Scenario, onProgress?: (done: number) => void): McResult {
  const begin = Date.now();
  const c = compile(s);
  const { paths, seed, targetSuccess, bandLow, bandHigh } = s.random;
  const rngFor = (path: number) => new Rng(pathSeed(seed, path));
  const width = c.months * c.accounts.length;

  // 各退休年齡共用同一張報酬表，比較時差異才只來自年齡。
  const sweepPaths = Math.min(paths, SWEEP_MAX_PATHS);
  const table = new Float64Array(width * sweepPaths);
  for (let path = 0; path < sweepPaths; path++) fillFactors(c, rngFor(path), table, path * width);

  const successAt = (age: number) => {
    const retireMonth = monthOfAge(c, age);
    let ok = 0;
    for (let path = 0; path < sweepPaths; path++) {
      const out = runPath(c, { retireMonth, factors: table, factorOffset: path * width, stopOnShortfall: true });
      if (out.depletedMonth === null) ok++;
    }
    return ok / sweepPaths;
  };

  // 從固定報酬的答案往兩邊走，成功率進入 0 或 1 的平台後就不再計算。
  const firstAge = Math.ceil(c.startAge);
  const lastAge = Math.floor(c.endAge) - 1;
  const span = lastAge - firstAge + 1;
  const cashflow = findCashflowRetire(c);
  const center = Math.min(lastAge, Math.max(firstAge, cashflow === null ? lastAge : Math.round(c.ages[cashflow])));
  const sweep: McResult['sweep'] = [];
  const stepSweep = (age: number) => {
    const success = successAt(age);
    sweep.push({ age, success });
    onProgress?.(0.7 * Math.min(1, sweep.length / Math.min(span, 30)));
    return success;
  };
  for (let age = center; age <= lastAge; age++) if (stepSweep(age) >= 1 - PLATEAU) break;
  for (let age = center - 1; age >= firstAge; age--) if (stepSweep(age) <= PLATEAU) break;
  sweep.sort((a, b) => a.age - b.age);
  const successAge = sweep.find((point) => point.success >= targetSuccess)?.age ?? null;

  const retireAge = s.basics.retireMode === 'fixed' ? s.basics.retireAge : successAge;
  const retireMonth = retireAge === null ? null : monthOfAge(c, retireAge);

  const count = c.series.length;
  const snaps = c.snapMonths.length;
  const buffer = new Float64Array(count * snaps * paths);
  const factors = new Float64Array(width);
  let successes = 0;
  for (let path = 0; path < paths; path++) {
    fillFactors(c, rngFor(path), factors, 0);
    const out = runPath(c, {
      retireMonth,
      factors,
      snapshots: buffer,
      snapshotOffset: path * count * snaps,
    });
    if (out.depletedMonth === null) successes++;
    if (path % 100 === 99) onProgress?.(0.7 + (0.25 * path) / paths);
  }

  onProgress?.(0.97);

  const bands: Record<string, Band> = {};
  const column = new Float64Array(paths);
  c.series.forEach((series, k) => {
    const band: Band = { low: [], mid: [], high: [] };
    for (let i = 0; i < snaps; i++) {
      for (let path = 0; path < paths; path++) column[path] = buffer[path * count * snaps + i * count + k];
      column.sort();
      band.low.push(quantile(column, bandLow));
      band.mid.push(quantile(column, 0.5));
      band.high.push(quantile(column, bandHigh));
    }
    bands[series.id] = band;
  });

  return {
    ages: c.snapMonths.map((m) => c.ages[m]),
    bands,
    successRate: successes / paths,
    sweep,
    successAge,
    retireAge,
    paths,
    bandLow,
    bandHigh,
    elapsedMs: Date.now() - begin,
  };
}
