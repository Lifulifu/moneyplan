import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import type { SimResult } from '../../engine/simulate';
import { useActive, useStore } from '../../state/store';
import type { Simulation } from '../../state/useSimulation';
import { formatAge, formatWan } from '../format';

const MAX_NAMES = 4;

function endNetWorth(result: SimResult, real: boolean): number {
  const net = result.values[result.series.findIndex((s) => s.id === 'netWorth')];
  const last = net.length - 1;
  return real ? net[last] / result.index[last] : net[last];
}

function ageChange(now: number | null, base: number | null): string {
  if (now === null || base === null) return '';
  const delta = +(now - base).toFixed(1);
  if (delta === 0) return '，沒有變化';
  return `，${delta < 0 ? '提早' : '延後'} ${Math.abs(delta)} 年`;
}

function moneyChange(now: number, base: number): string {
  const delta = now - base;
  return Math.round(delta) === 0 ? '，沒有變化' : `，${delta < 0 ? '少' : '多'} ${formatWan(Math.abs(delta))}`;
}

// 有項目被排除時，直接列出和基準的差距，不用自己記數字。
export function ComparisonBanner({ sim }: { sim: Simulation }) {
  const update = useStore((s) => s.update);
  const real = useStore((s) => s.real);
  const { endAge, retireMode } = useActive().basics;
  const { result, baseline, changes } = sim;
  if (!result || !baseline) return null;

  const names = changes.slice(0, MAX_NAMES).join('、');
  const more = changes.length > MAX_NAMES ? ` 等 ${changes.length} 項` : '';
  const now = endNetWorth(result, real);
  const base = endNetWorth(baseline, real);

  return (
    <Alert
      severity="info"
      variant="outlined"
      action={
        <Button
          color="inherit"
          size="small"
          sx={{ whiteSpace: 'nowrap' }}
          onClick={() =>
            update((d) => {
              const all = (items: { enabled: boolean }[]) => items.forEach((item) => (item.enabled = true));
              all(d.incomes);
              all(d.expenses);
              all(d.accounts);
              all(d.properties);
              d.properties.forEach((property) => all(property.loan.prepayments));
              all(d.events);
              d.stress.forEach((item) => (item.enabled = false));
            })
          }
        >
          全部還原
        </Button>
      }
    >
      已調整：{names}
      {more}
      <br />
      固定報酬下，財富自由 {formatAge(result.cashflowAge)}（原本 {formatAge(baseline.cashflowAge)}
      {ageChange(result.cashflowAge, baseline.cashflowAge)}）
      {/* 現金流法的退休年齡會跟著變，終點淨資產只是撐到終點的餘額，不適合比較。 */}
      {retireMode === 'fixed' && (
        <>
          <br />
          {endAge} 歲淨資產 {formatWan(now)}（原本 {formatWan(base)}
          {moneyChange(now, base)}）
        </>
      )}
    </Alert>
  );
}
