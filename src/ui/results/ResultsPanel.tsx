import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useActive, useStore } from '../../state/store';
import type { Simulation } from '../../state/useSimulation';
import { SwitchField } from '../fields';
import { ComparisonBanner } from './ComparisonBanner';
import { Kpis } from './Kpis';
import { MainChart } from './MainChart';
import { SuccessChart } from './SuccessChart';
import { YearTable } from './YearTable';

export function ResultControls({ progress }: { progress: number | null }) {
  const scenario = useActive();
  const update = useStore((s) => s.update);
  const real = useStore((s) => s.real);
  const stacked = useStore((s) => s.stacked);
  const setView = useStore((s) => s.setView);
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        <SwitchField
          label="隨機報酬"
          checked={scenario.random.enabled}
          onChange={(enabled) => update((d) => void (d.random.enabled = enabled))}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={real ? 'real' : 'nominal'}
          onChange={(_, value) => value && setView({ real: value === 'real' })}
          aria-label="幣值"
        >
          <ToggleButton value="real">今天幣值</ToggleButton>
          <ToggleButton value="nominal">名目</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={stacked ? 'stacked' : 'lines'}
          onChange={(_, value) => value && setView({ stacked: value === 'stacked' })}
          aria-label="圖表形式"
        >
          <ToggleButton value="lines">折線</ToggleButton>
          <ToggleButton value="stacked">堆疊</ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {progress !== null && <LinearProgress variant="determinate" value={progress * 100} aria-label="隨機模擬進度" />}
    </Stack>
  );
}

export function ChartView({ sim, chartHeight }: { sim: Simulation; chartHeight: number }) {
  const scenario = useActive();
  const real = useStore((s) => s.real);
  if (sim.error) return <Alert severity="error">無法計算：{sim.error}</Alert>;
  if (!sim.result) return null;
  return (
    <Stack spacing={2}>
      <ResultControls progress={sim.progress} />
      <ComparisonBanner sim={sim} />
      <Kpis
        result={sim.result}
        mc={sim.mc}
        real={real}
        endAge={scenario.basics.endAge}
        target={scenario.random.targetSuccess}
      />
      <Box>
        <Typography variant="subtitle2" gutterBottom>
          各部位資產隨年齡變化（{real ? '今天幣值' : '名目'}）
        </Typography>
        <MainChart result={sim.result} mc={sim.mc} height={chartHeight} />
      </Box>
      {sim.mc && <SuccessChart mc={sim.mc} target={scenario.random.targetSuccess} />}
    </Stack>
  );
}

export function TableView({ sim, height }: { sim: Simulation; height: number }) {
  if (!sim.result) return null;
  return <YearTable result={sim.result} height={height} />;
}

export function ResultsPanel({ sim }: { sim: Simulation }) {
  return (
    <Stack spacing={2} divider={<Divider />} sx={{ p: 2 }}>
      <ChartView sim={sim} chartHeight={440} />
      <TableView sim={sim} height={460} />
    </Stack>
  );
}
