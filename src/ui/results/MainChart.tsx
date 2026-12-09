import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { LineChart, lineClasses } from '@mui/x-charts/LineChart';
import { useMemo, useState } from 'react';
import type { McResult } from '../../engine/montecarlo';
import type { SimResult } from '../../engine/simulate';
import { useActive, useStore } from '../../state/store';
import { formatAxis, formatWan } from '../format';
import { useSeriesColors } from './useSeriesColors';

const MAX_POSITIONS = 8;
const MIN_RANGE = 5;

interface Position {
  id: string;
  name: string;
  data: number[];
  color: string;
}

export function MainChart({ result, mc, height }: { result: SimResult; mc: McResult | null; height: number }) {
  const real = useStore((s) => s.real);
  const stacked = useStore((s) => s.stacked);
  const hidden = useStore((s) => s.hidden);
  const bandSeries = useStore((s) => s.bandSeries);
  const setView = useStore((s) => s.setView);
  const palette = useSeriesColors();
  const scenario = useActive();
  const slotKey = [
    ...scenario.accounts.map((a) => a.id),
    ...scenario.properties.map((p) => p.id),
    ...scenario.properties.map((p) => `${p.id}:loan`),
  ].join(',');
  const slots = useMemo(() => slotKey.split(','), [slotKey]);
  const toggle = (id: string) => setView({ hidden: { ...hidden, [id]: !hidden[id] } });

  const firstAge = Math.ceil(result.ages[0]);
  const lastAge = Math.floor(result.ages[result.ages.length - 1]);
  const [range, setRange] = useState<[number, number] | null>(null);
  const fromAge = Math.max(firstAge, range?.[0] ?? firstAge);
  const toAge = Math.min(lastAge, range?.[1] ?? lastAge);
  const begin = range ? result.ages.findIndex((age) => age >= fromAge - 1e-9) : 0;
  const end = range ? result.ages.findLastIndex((age) => age <= toAge + 1e-9) + 1 : result.ages.length;
  const clip = (data: number[]) => data.slice(begin, end);
  const ages = clip(result.ages);

  const view = useMemo(() => {
    const scale = (data: number[]) => (real ? data.map((v, i) => v / result.index[i]) : data);
    const byKind = (kinds: string[]) =>
      result.series.flatMap((s, k) => (kinds.includes(s.kind) ? [{ ...s, data: scale(result.values[k]) }] : []));
    const items = byKind(['account', 'property', 'loan']);
    // 顏色依項目在完整清單的位置決定，排除某個項目時其他部位不會換色。
    // 分類色只有八個，超過時把最後幾個部位併成「其他」，明細表仍列出全部。
    const folded = slots.length > MAX_POSITIONS;
    const limit = folded ? MAX_POSITIONS - 1 : MAX_POSITIONS;
    const slotOf = (id: string) => slots.indexOf(id);
    const positions: Position[] = items
      .filter((item) => slotOf(item.id) < limit)
      .map((item) => ({ id: item.id, name: item.name, data: item.data, color: palette[slotOf(item.id)] }));
    const rest = items.filter((item) => slotOf(item.id) >= limit);
    if (rest.length > 0) {
      positions.push({
        id: 'others',
        name: '其他',
        data: result.ages.map((_, i) => rest.reduce((sum, item) => sum + item.data[i], 0)),
        color: palette[MAX_POSITIONS - 1],
      });
    }
    const pick = (id: string) => scale(result.values[result.series.findIndex((s) => s.id === id)]);
    return { positions, netWorth: pick('netWorth'), liquid: pick('liquid') };
  }, [result, real, palette, slots]);

  const format = (value: number | null) => (value === null ? '' : formatWan(value));
  const series = [];
  for (const position of view.positions) {
    if (hidden[position.id]) continue;
    series.push({
      id: position.id,
      label: position.name,
      data: clip(position.data),
      color: position.color,
      showMark: false,
      area: stacked,
      stack: stacked ? 'positions' : undefined,
      stackOffset: 'diverging' as const,
      valueFormatter: format,
    });
  }
  const ink = 'var(--mui-palette-text-primary)';
  const muted = 'var(--mui-palette-text-secondary)';
  if (!hidden.liquid) {
    series.push({ id: 'liquid', label: '可動用資產', data: clip(view.liquid), color: muted, showMark: false, valueFormatter: format });
  }
  if (!hidden.netWorth) {
    series.push({ id: 'netWorth', label: '淨資產', data: clip(view.netWorth), color: ink, showMark: false, valueFormatter: format });
  }

  if (mc && !stacked) {
    const band = mc.bands[bandSeries] ?? mc.bands.netWorth;
    const rescale = (data: number[]) => clip(real ? data.map((v, i) => v / result.index[i]) : data);
    const low = rescale(band.low);
    const mid = rescale(band.mid);
    const high = rescale(band.high);
    const percent = (q: number) => Math.round(q * 100);
    series.push({
      id: 'bandLow',
      label: `第 ${percent(mc.bandLow)} 百分位`,
      data: low,
      color: muted,
      showMark: false,
      stack: 'band',
      valueFormatter: format,
    });
    series.push({
      id: 'bandHigh',
      label: `第 ${percent(mc.bandHigh)} 百分位`,
      data: high.map((v, i) => v - low[i]),
      color: muted,
      showMark: false,
      area: true,
      stack: 'band',
      valueFormatter: (_: number | null, { dataIndex }: { dataIndex: number }) => formatWan(high[dataIndex]),
    });
    series.push({ id: 'bandMid', label: '隨機中位數', data: mid, color: muted, showMark: false, valueFormatter: format });
  }

  const marks = new Map<number, string[]>();
  const mark = (age: number | null, label: string) => {
    if (age === null || age < ages[0] || age > ages[ages.length - 1]) return;
    const key = Math.round(age * 12) / 12;
    marks.set(key, [...(marks.get(key) ?? []), label]);
  };
  result.purchases.forEach((p) => mark(p.age, `買${p.name}`));
  if (!mc) mark(result.cashflowAge, '財富自由');
  mark(result.retireAge, '退休');
  const ordered = [...marks.entries()].sort((a, b) => a[0] - b[0]);

  const legend = [
    { id: 'netWorth', name: '淨資產', color: ink },
    { id: 'liquid', name: '可動用資產', color: muted },
    ...view.positions.map((p) => ({ id: p.id, name: p.name, color: p.color })),
  ];

  const lines = series.map((item) => ({ ...item, curve: 'linear' as const }));

  return (
    <Stack spacing={1}>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }} role="group" aria-label="切換顯示的部位">
        {legend.map((item) => (
          <Chip
            key={item.id}
            size="small"
            variant={hidden[item.id] ? 'outlined' : 'filled'}
            onClick={() => toggle(item.id)}
            aria-pressed={!hidden[item.id]}
            sx={{ opacity: hidden[item.id] ? 0.55 : 1 }}
            icon={
              <Box
                component="span"
                sx={{ width: 10, height: 10, borderRadius: '50%', ml: '6px !important', bgcolor: item.color, flexShrink: 0 }}
              />
            }
            label={item.name}
          />
        ))}
      </Stack>
      {mc && !stacked && (
        <FormControl sx={{ maxWidth: 240 }}>
          <InputLabel id="band-series">隨機區間顯示</InputLabel>
          <Select
            labelId="band-series"
            label="隨機區間顯示"
            value={mc.bands[bandSeries] ? bandSeries : 'netWorth'}
            onChange={(event) => setView({ bandSeries: event.target.value })}
          >
            {result.series.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}
      {stacked && mc && (
        <Typography variant="caption" color="text.secondary">
          堆疊圖不顯示隨機區間，因為各部位的百分位相加不等於淨資產的百分位。
        </Typography>
      )}
      <LineChart
        height={height}
        series={lines}
        hideLegend
        grid={{ horizontal: true }}
        axisHighlight={{ x: 'line' }}
        skipAnimation
        xAxis={[
          {
            data: ages,
            scaleType: 'linear',
            min: ages[0],
            max: ages[ages.length - 1],
            tickMinStep: 1,
            height: 52,
            label: '年齡',
            valueFormatter: (age: number, context) =>
              context.location === 'tooltip' ? `${Math.round(age)} 歲` : `${Math.round(age)}`,
          },
        ]}
        yAxis={[
          {
            width: 76,
            domainLimit: (min, max) => ({ min: Math.min(0, +min * 1.05), max: +max * 1.05 }),
            valueFormatter: (value: number) => formatAxis(value),
          },
        ]}
        sx={{
          [`& .${lineClasses.line}`]: { strokeWidth: 2 },
          [`& .${lineClasses.line}[data-series="netWorth"]`]: { strokeWidth: 3 },
          [`& .${lineClasses.line}[data-series="bandLow"], & .${lineClasses.line}[data-series="bandHigh"]`]: {
            strokeWidth: 0,
          },
          [`& .${lineClasses.line}[data-series="bandMid"]`]: { strokeDasharray: '2 3' },
          [`& .${lineClasses.area}[data-series="bandHigh"]`]: { fillOpacity: 0.16 },
          [`& .${lineClasses.area}:not([data-series="bandHigh"])`]: { fillOpacity: 0.75 },
        }}
      >
        {ordered.map(([age, labels], i) => (
          <ChartsReferenceLine
            key={age}
            x={age}
            label={labels.join('・')}
            labelAlign="start"
            spacing={{ x: 4, y: 4 + (i % 3) * 16 }}
            lineStyle={{ strokeDasharray: '3 3', stroke: muted }}
            labelStyle={{ fontSize: 12, fill: muted }}
          />
        ))}
      </LineChart>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', px: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          顯示 {fromAge}～{toAge} 歲
        </Typography>
        <Slider
          size="small"
          min={firstAge}
          max={lastAge}
          value={[fromAge, toAge]}
          disableSwap
          valueLabelDisplay="auto"
          onChange={(_, value: number | number[]) => {
            const [low, high] = value as number[];
            if (high - low >= MIN_RANGE) setRange([low, high]);
          }}
          getAriaLabel={(i) => (i === 0 ? '顯示範圍起始年齡' : '顯示範圍結束年齡')}
        />
      </Stack>
    </Stack>
  );
}
