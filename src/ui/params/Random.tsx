import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { Advanced, FieldGrid, NumField, PctField, SwitchField } from '../fields';
import { useEdit } from './useEdit';

export function RandomSection() {
  const { s, update } = useEdit();
  const r = s.random;
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        每個月的對數報酬抽自常態分布，平均來自各帳戶的年報酬率，標準差來自年波動率。
      </Alert>
      <SwitchField label="套用隨機報酬" info="randomToggle" checked={r.enabled} onChange={(v) => update((d) => void (d.random.enabled = v))} />
      <Advanced note={`${r.paths.toLocaleString('zh-TW')} 次，目標成功率 ${Math.round(r.targetSuccess * 100)}%`}>
        <FieldGrid>
          <NumField label="模擬次數" info="paths" value={r.paths} min={100} max={10000} commitOnBlur onChange={(v) => update((d) => void (d.random.paths = Math.round(v)))} />
          <NumField label="隨機種子" info="seed" value={r.seed} min={0} commitOnBlur onChange={(v) => update((d) => void (d.random.seed = Math.round(v)))} />
          <PctField label="目標成功率" info="targetSuccess" value={r.targetSuccess} min={1} max={100} commitOnBlur onChange={(v) => update((d) => void (d.random.targetSuccess = v))} />
          <PctField label="區間下緣" info="bandRange" value={r.bandLow} min={1} max={49} commitOnBlur onChange={(v) => update((d) => void (d.random.bandLow = v))} />
          <PctField label="區間上緣" value={r.bandHigh} min={51} max={99} commitOnBlur onChange={(v) => update((d) => void (d.random.bandHigh = v))} />
        </FieldGrid>
      </Advanced>
    </Stack>
  );
}
