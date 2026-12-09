import type { Scenario } from '../model/types';
import { compile, type Compiled, type SeriesDef } from './compile';
import { runPath, type PathOutcome, type YearRow } from './path';

export interface AgePoint {
  age: number;
  nominal: number;
  real: number;
}

export interface SimResult {
  series: SeriesDef[];
  ages: number[];
  index: number[];
  values: number[][]; // [series][快照]，名目金額
  rows: (YearRow & { balances: number[] })[];
  retireAge: number | null;
  cashflowAge: number | null; // 資產撐得到終點的最早退休年齡
  depletedAge: number | null;
  shortfall: number;
  peak: AgePoint;
  purchases: { name: string; age: number }[];
}

function ageOf(c: Compiled, month: number | null): number | null {
  return month === null ? null : c.ages[month];
}

// 最早的退休月份，讓資產撐到模擬結束；連一直工作都撐不到時回傳 null。
export function findCashflowRetire(c: Compiled): number | null {
  const survives = (month: number) =>
    runPath(c, { retireMonth: month, stopOnShortfall: true }).depletedMonth === null;
  let hit = -1;
  for (let month = 0; month <= c.months; month += 12) {
    if (survives(month)) {
      hit = month;
      break;
    }
  }
  if (hit < 0) return survives(c.months) ? c.months : null;
  let low = Math.max(0, hit - 12);
  let high = hit;
  if (low === high) return high;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (survives(middle)) high = middle;
    else low = middle;
  }
  return high;
}

export function monthOfAge(c: Compiled, age: number): number {
  return Math.max(0, Math.round((age - c.startAge) * 12));
}

// retireAgeOverride 讓隨機模式下的固定路徑，與成功率算出的退休年齡一致。
export function simulate(s: Scenario, retireAgeOverride?: number | null): SimResult {
  const c = compile(s);
  const cashflowMonth = findCashflowRetire(c);

  let retireMonth: number | null;
  if (retireAgeOverride !== undefined) {
    retireMonth = retireAgeOverride === null ? null : monthOfAge(c, retireAgeOverride);
  } else if (s.basics.retireMode === 'fixed') {
    retireMonth = monthOfAge(c, s.basics.retireAge);
  } else {
    retireMonth = cashflowMonth;
  }

  const count = c.series.length;
  const snaps = c.snapMonths.length;
  const buffer = new Float64Array(count * snaps);
  const rawRows: YearRow[] = [];
  const outcome: PathOutcome = runPath(c, { retireMonth, rows: rawRows, snapshots: buffer });

  const values = c.series.map((_, k) => Array.from({ length: snaps }, (_, i) => buffer[i * count + k]));
  const index = c.snapMonths.map((m) => c.index[m]);
  const net = values[c.seriesIdx.netWorth];
  let peakAt = 0;
  net.forEach((v, i) => {
    if (v / index[i] > net[peakAt] / index[peakAt]) peakAt = i;
  });

  return {
    series: c.series,
    ages: c.snapMonths.map((m) => c.ages[m]),
    index,
    values,
    rows: rawRows.map((row, i) => ({ ...row, balances: c.series.map((_, k) => values[k][i + 1]) })),
    retireAge: ageOf(c, outcome.retireMonth),
    cashflowAge: ageOf(c, cashflowMonth),
    depletedAge: ageOf(c, outcome.depletedMonth),
    shortfall: outcome.shortfall,
    peak: { age: c.ages[c.snapMonths[peakAt]], nominal: net[peakAt], real: net[peakAt] / index[peakAt] },
    purchases: c.properties
      .filter((p) => p.buyMonth > 0 && p.buyMonth < c.months)
      .map((p) => ({ name: p.name, age: c.ages[p.buyMonth] })),
  };
}
