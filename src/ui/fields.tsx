import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Paper from '@mui/material/Paper';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { help, type HelpTopic } from './help';

const show = (value: number) => String(+value.toFixed(6));

export function InfoButton({ topic }: { topic: HelpTopic }) {
  const { title, body } = help[topic];
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton
        size="small"
        aria-label={`${title}說明`}
        aria-haspopup="dialog"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <InfoOutlined fontSize="small" />
      </IconButton>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { p: 2, maxWidth: 340 }, role: 'dialog', 'aria-label': title } }}
      >
        <Stack spacing={1}>
          <Typography variant="subtitle2">{title}</Typography>
          {body.map((paragraph) => (
            <Typography key={paragraph} variant="body2" color="text.secondary">
              {paragraph}
            </Typography>
          ))}
        </Stack>
      </Popover>
    </>
  );
}

export function SubHeading({ info, children }: { info?: HelpTopic; children: ReactNode }) {
  return (
    <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
      <Typography variant="subtitle2">{children}</Typography>
      {info && <InfoButton topic={info} />}
    </Stack>
  );
}

function endAdornment(unit?: string, info?: HelpTopic) {
  if (!unit && !info) return undefined;
  return (
    <InputAdornment position="end">
      {unit}
      {info && <InfoButton topic={info} />}
    </InputAdornment>
  );
}

interface NumFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  scale?: number; // 顯示值 = 儲存值 × scale
  commitOnBlur?: boolean;
  disabled?: boolean;
  helperText?: string;
  info?: HelpTopic;
}

export function NumField(props: NumFieldProps) {
  const { label, value, onChange, unit, min, max, scale = 1, commitOnBlur, disabled, helperText, info } = props;
  const shown = show(value * scale);
  const [text, setText] = useState(shown);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(shown);
  }, [shown]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) return null;
    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, parsed));
    onChange(clamped / scale);
    return clamped;
  };

  return (
    <TextField
      label={label}
      value={text}
      disabled={disabled}
      helperText={helperText}
      onFocus={() => {
        focused.current = true;
      }}
      onChange={(event) => {
        setText(event.target.value);
        if (!commitOnBlur) commit(event.target.value);
      }}
      onBlur={() => {
        focused.current = false;
        const committed = commit(text);
        setText(committed === null ? shown : show(committed));
      }}
      slotProps={{
        htmlInput: { inputMode: 'decimal' },
        input: { endAdornment: endAdornment(unit, info) },
      }}
    />
  );
}

export function PctField(props: Omit<NumFieldProps, 'scale' | 'unit'>) {
  return <NumField {...props} scale={100} unit="%" />;
}

// 空白代表「不設定」，例如不賣房、不鎖定。
export function OptionalAgeField(props: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  helperText?: string;
  info?: HelpTopic;
}) {
  const { label, value, onChange, helperText, info } = props;
  const [text, setText] = useState(value === null ? '' : show(value));
  return (
    <TextField
      label={label}
      value={text}
      helperText={helperText}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        const parsed = Number(text);
        if (text.trim() === '' || !Number.isFinite(parsed)) {
          setText('');
          onChange(null);
        } else {
          onChange(parsed);
        }
      }}
      slotProps={{
        htmlInput: { inputMode: 'decimal' },
        inputLabel: { shrink: true },
        input: { endAdornment: endAdornment('歲', info) },
      }}
    />
  );
}

export function SwitchField(props: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  info?: HelpTopic;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }}>
      <FormControlLabel
        sx={{ mr: 0.5 }}
        control={
          <Switch size="small" checked={props.checked} onChange={(event) => props.onChange(event.target.checked)} />
        }
        label={props.label}
        slotProps={{ typography: { variant: 'body2' } }}
      />
      {props.info && <InfoButton topic={props.info} />}
    </Stack>
  );
}

// 收起的參數仍會參與計算，note 用來顯示裡面設定了什麼。
export function Advanced(props: { label?: string; note?: string; children: ReactNode }) {
  const { label = '進階選項', note, children } = props;
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ gridColumn: '1 / -1' }}>
      <Button
        size="small"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        endIcon={<ExpandMore sx={{ transform: open ? 'rotate(180deg)' : 'none' }} />}
        sx={{ color: 'text.secondary', textAlign: 'left' }}
      >
        {note ? `${label}（${note}）` : label}
      </Button>
      <Collapse in={open} unmountOnExit>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {children}
        </Stack>
      </Collapse>
    </Box>
  );
}

export function rateNote(segments: { value: number }[]): string {
  return segments.length > 1 ? `${segments.length} 段` : `${+(segments[0].value * 100).toFixed(2)}%`;
}

export function countNote(count: number): string | undefined {
  return count > 0 ? `${count} 項有設定` : undefined;
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 1.5 }}>
      {children}
    </Box>
  );
}

export function VisibilityToggle(props: { name: string; enabled: boolean; onChange: (enabled: boolean) => void }) {
  const { name, enabled, onChange } = props;
  return (
    <Tooltip title={enabled ? '計入計算，點一下暫時排除' : '已排除，點一下計入'}>
      <IconButton aria-label={`${name}：計入計算`} aria-pressed={enabled} onClick={() => onChange(!enabled)}>
        {enabled ? <Visibility /> : <VisibilityOff />}
      </IconButton>
    </Tooltip>
  );
}

export function ItemCard(props: {
  name: string;
  onName: (name: string) => void;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  onDelete?: () => void;
  deleteLabel?: string;
  children: ReactNode;
}) {
  const { name, onName, enabled, onToggle, onDelete, deleteLabel, children } = props;
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderStyle: enabled ? 'solid' : 'dashed' }}>
      <Stack spacing={1.5} sx={{ opacity: enabled ? 1 : 0.6 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <TextField label="名稱" value={name} onChange={(event) => onName(event.target.value)} />
          <VisibilityToggle name={name} enabled={enabled} onChange={onToggle} />
          {onDelete && (
            <Tooltip title={deleteLabel ?? '刪除'}>
              <IconButton aria-label={deleteLabel ?? '刪除'} onClick={onDelete}>
                <DeleteOutlined />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
        {!enabled && (
          <Typography variant="caption" color="text.secondary">
            未計入計算
          </Typography>
        )}
        {children}
      </Stack>
    </Paper>
  );
}
