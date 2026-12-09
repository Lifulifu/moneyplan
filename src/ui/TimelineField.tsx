import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import Schedule from '@mui/icons-material/Schedule';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { sortByAge } from '../engine/timeline';
import type { AmountSegment, RateSegment } from '../model/types';
import { InfoButton, NumField } from './fields';
import type { HelpTopic } from './help';

interface Common {
  label: string;
  startAge: number;
  endAge: number;
  unit?: string;
  helperText?: string;
  info?: HelpTopic;
}

type Props =
  | (Common & { kind: 'rate'; segments: RateSegment[]; onChange: (segments: RateSegment[]) => void })
  | (Common & { kind: 'amount'; segments: AmountSegment[]; onChange: (segments: AmountSegment[]) => void });

const nextAge = (ages: number[], startAge: number, endAge: number) => {
  const last = Math.max(startAge, ...ages);
  return Math.min(Math.floor(last) + 5, Math.floor(endAge) - 1);
};

export function TimelineField(props: Props) {
  const { label, startAge, endAge, unit, helperText, kind, info } = props;
  const segments = props.segments as AmountSegment[];
  const onChange = props.onChange as (segments: AmountSegment[]) => void;
  const [open, setOpen] = useState(segments.length > 1);
  const isRate = kind === 'rate';
  const scale = isRate ? 100 : 1;
  const shownUnit = isRate ? '%' : (unit ?? '萬');

  const patch = (i: number, change: Partial<AmountSegment>) =>
    onChange(segments.map((segment, k) => (k === i ? { ...segment, ...change } : segment)));
  const summary = segments
    .map((s) => `${+s.fromAge.toFixed(1)} 歲起 ${+(s.value * scale).toFixed(2)}${shownUnit}`)
    .join('，');

  return (
    <Box sx={{ gridColumn: '1 / -1' }}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        {segments.length === 1 ? (
          <NumField
            label={label}
            value={segments[0].value}
            scale={scale}
            unit={shownUnit}
            helperText={helperText}
            onChange={(value) => patch(0, { value })}
          />
        ) : (
          <TextField label={label} value={summary} disabled helperText={helperText} />
        )}
        <Tooltip title="依年齡分段">
          <IconButton aria-label={`${label}：依年齡分段`} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Badge badgeContent={segments.length > 1 ? segments.length : 0} color="primary">
              <Schedule />
            </Badge>
          </IconButton>
        </Tooltip>
        {info && (
          <Box sx={{ pt: 0.5 }}>
            <InfoButton topic={info} />
          </Box>
        )}
      </Stack>
      <Collapse in={open} unmountOnExit>
        <Stack spacing={1} sx={{ mt: 1, pl: 1, borderLeft: 2, borderColor: 'divider' }}>
          {segments.map((segment, i) => (
            <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
              <Box sx={{ width: 84, flexShrink: 0 }}>
                {i === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    從起始
                  </Typography>
                ) : (
                  <NumField
                    label="起始年齡"
                    unit="歲"
                    value={segment.fromAge}
                    min={startAge}
                    max={endAge}
                    commitOnBlur
                    onChange={(fromAge) => {
                      const next = segments.map((s, k) => (k === i ? { ...s, fromAge } : s));
                      onChange([next[0], ...sortByAge(next.slice(1))]);
                    }}
                  />
                )}
              </Box>
              <Box sx={{ width: 104, flexShrink: 0 }}>
                <NumField
                  label={isRate ? '比率' : '金額'}
                  value={segment.value}
                  scale={scale}
                  unit={shownUnit}
                  onChange={(value) => patch(i, { value })}
                />
              </Box>
              {!isRate && (
                <>
                  <Box sx={{ width: 92, flexShrink: 0 }}>
                    <NumField
                      label="年成長"
                      value={segment.growth}
                      scale={100}
                      unit="%"
                      onChange={(growth) => patch(i, { growth })}
                    />
                  </Box>
                  <FormControlLabel
                    sx={{ mr: 0 }}
                    control={
                      <Checkbox
                        size="small"
                        checked={segment.inflate}
                        onChange={(event) => patch(i, { inflate: event.target.checked })}
                      />
                    }
                    label="隨通膨"
                    slotProps={{ typography: { variant: 'body2' } }}
                  />
                </>
              )}
              {i > 0 && (
                <Tooltip title="刪除這個時段">
                  <IconButton
                    size="small"
                    aria-label="刪除這個時段"
                    onClick={() => onChange(segments.filter((_, k) => k !== i))}
                  >
                    <Close fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          ))}
          <Box>
            <Button
              size="small"
              startIcon={<Add />}
              onClick={() => {
                const last = segments[segments.length - 1];
                const fromAge = nextAge(segments.map((s) => s.fromAge), startAge, endAge);
                onChange([...segments, { ...last, fromAge }]);
              }}
            >
              新增時段
            </Button>
          </Box>
        </Stack>
      </Collapse>
    </Box>
  );
}
