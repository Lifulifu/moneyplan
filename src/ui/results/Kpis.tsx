import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlined from '@mui/icons-material/ErrorOutlined';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import type { McResult } from '../../engine/montecarlo';
import type { SimResult } from '../../engine/simulate';
import { formatAge, formatPercent, formatWan } from '../format';

function Stat(props: { label: string; value: string; note?: string; icon?: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {props.label}
      </Typography>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.25 }}>
        {props.icon}
        <Typography variant="h6" component="div" sx={{ lineHeight: 1.3 }}>
          {props.value}
        </Typography>
      </Stack>
      {props.note && (
        <Typography variant="caption" color="text.secondary" component="div">
          {props.note}
        </Typography>
      )}
    </Paper>
  );
}

export function Kpis(props: { result: SimResult; mc: McResult | null; real: boolean; endAge: number; target: number }) {
  const { result, mc, real, endAge, target } = props;
  const { depletedAge, shortfall, peak, cashflowAge, retireAge } = result;
  return (
    <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
      <Stat label={mc ? '財富自由（固定報酬）' : '財富自由'} value={formatAge(cashflowAge)} note="資產撐得到終點" />
      <Stat label="這個情境的退休年齡" value={formatAge(retireAge)} />
      <Stat
        label="淨資產高峰"
        value={formatWan(real ? peak.real : peak.nominal)}
        note={`${formatAge(peak.age)}${real ? '，今天幣值' : '，名目'}`}
      />
      {depletedAge === null ? (
        <Stat
          label="資金狀況"
          value={`撐到 ${endAge} 歲`}
          icon={<CheckCircleOutlined fontSize="small" color="success" />}
        />
      ) : (
        <Stat
          label="資金用盡"
          value={formatAge(depletedAge)}
          note={`累積缺口 ${formatWan(shortfall)}（名目）`}
          icon={<ErrorOutlined fontSize="small" color="error" />}
        />
      )}
      {mc && (
        <>
          <Stat label="隨機：撐到終點的機率" value={formatPercent(mc.successRate)} note={`${mc.paths.toLocaleString('zh-TW')} 次模擬`} />
          <Stat label={`隨機：成功率 ${formatPercent(target)} 的退休年齡`} value={formatAge(mc.successAge)} />
        </>
      )}
    </Box>
  );
}
