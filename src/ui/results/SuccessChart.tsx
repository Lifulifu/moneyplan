import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { LineChart } from '@mui/x-charts/LineChart';
import type { McResult } from '../../engine/montecarlo';
import { formatPercent } from '../format';
import { useSeriesColors } from './useSeriesColors';

export function SuccessChart({ mc, target }: { mc: McResult; target: number }) {
  const palette = useSeriesColors();
  const muted = 'var(--mui-palette-text-secondary)';
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">幾歲退休，資產撐到終點的機率</Typography>
      <Typography variant="caption" color="text.secondary">
        每個年齡最多跑 500 條路徑，一旦進入 0% 或 100% 就不再往外計算。
      </Typography>
      <LineChart
        height={260}
        hideLegend
        skipAnimation
        grid={{ horizontal: true }}
        series={[
          {
            id: 'success',
            label: '成功率',
            data: mc.sweep.map((p) => p.success * 100),
            color: palette[0],
            showMark: false,
            curve: 'linear',
            valueFormatter: (value: number | null) => (value === null ? '' : `${Math.round(value)}%`),
          },
        ]}
        xAxis={[
          {
            data: mc.sweep.map((p) => p.age),
            scaleType: 'linear',
            label: '退休年齡',
            tickMinStep: 1,
            height: 52,
            valueFormatter: (age: number) => `${age}`,
          },
        ]}
        yAxis={[{ min: 0, max: 100, width: 48, valueFormatter: (value: number) => `${value}%` }]}
      >
        <ChartsReferenceLine
          y={target * 100}
          label={`目標 ${formatPercent(target)}`}
          labelAlign="start"
          lineStyle={{ strokeDasharray: '3 3', stroke: muted }}
          labelStyle={{ fontSize: 12, fill: muted }}
        />
        {mc.successAge !== null && (
          <ChartsReferenceLine
            x={mc.successAge}
            label={`${mc.successAge} 歲`}
            labelAlign="end"
            lineStyle={{ strokeDasharray: '3 3', stroke: muted }}
            labelStyle={{ fontSize: 12, fill: muted }}
          />
        )}
      </LineChart>
    </Stack>
  );
}
