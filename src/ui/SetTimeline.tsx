import Add from '@mui/icons-material/Add';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { sortByAge } from '../engine/timeline';
import type { SetSegment } from '../model/types';
import { NumField } from './fields';

// 一整組設定跟著時段切換：新時段複製目前這組，再各自修改。
export function SetTimeline<T>(props: {
  segments: SetSegment<T>[];
  onChange: (segments: SetSegment<T>[]) => void;
  startAge: number;
  endAge: number;
  render: (value: T, patch: (value: T) => void) => ReactNode;
}) {
  const { segments, onChange, startAge, endAge, render } = props;
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, segments.length - 1);
  const current = segments[index];

  const replace = (next: SetSegment<T>[]) => {
    onChange(next);
  };

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        {segments.map((segment, i) => (
          <Chip
            key={i}
            size="small"
            label={i === 0 ? '從起始' : `${+segment.fromAge.toFixed(1)} 歲起`}
            color={i === index ? 'primary' : 'default'}
            variant={i === index ? 'filled' : 'outlined'}
            onClick={() => setSelected(i)}
          />
        ))}
        <Button
          size="small"
          startIcon={<Add />}
          onClick={() => {
            const last = segments[segments.length - 1];
            const fromAge = Math.min(Math.floor(Math.max(startAge, last.fromAge)) + 5, Math.floor(endAge) - 1);
            replace([...segments, { fromAge, value: structuredClone(current.value) }]);
            setSelected(segments.length);
          }}
        >
          新增時段
        </Button>
      </Stack>
      {index > 0 && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', maxWidth: 240 }}>
          <NumField
            label="起始年齡"
            unit="歲"
            value={current.fromAge}
            min={startAge}
            max={endAge}
            commitOnBlur
            onChange={(fromAge) => {
              const next = segments.map((s, k) => (k === index ? { ...s, fromAge } : s));
              const sorted = [next[0], ...sortByAge(next.slice(1))];
              replace(sorted);
              setSelected(sorted.findIndex((s) => s.fromAge === fromAge));
            }}
          />
          <Tooltip title="刪除這個時段">
            <IconButton
              aria-label="刪除這個時段"
              onClick={() => {
                replace(segments.filter((_, k) => k !== index));
                setSelected(index - 1);
              }}
            >
              <DeleteOutlined />
            </IconButton>
          </Tooltip>
        </Stack>
      )}
      {render(current.value, (value) => replace(segments.map((s, k) => (k === index ? { ...s, value } : s))))}
    </Stack>
  );
}
