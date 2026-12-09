import Add from '@mui/icons-material/Add';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import { newId } from '../../model/defaults';
import type { CashEvent, StressEvent } from '../../model/types';
import { Advanced, FieldGrid, InfoButton, ItemCard, NumField, PctField, SwitchField } from '../fields';
import { useEdit } from './useEdit';

function stressNote(stress: StressEvent[]) {
  const enabled = stress.filter((item) => item.enabled).length;
  return enabled > 0 ? `${enabled} 項啟用` : undefined;
}

export function EventSection() {
  const { s, update, startAge } = useEdit();
  const editEvent = (id: string, fn: (d: CashEvent) => void) =>
    update((d) => {
      const target = d.events.find((x) => x.id === id);
      if (target) fn(target);
    });
  const editStress = (id: string, fn: (d: StressEvent) => void) =>
    update((d) => {
      const target = d.stress.find((x) => x.id === id);
      if (target) fn(target);
    });
  return (
    <Stack spacing={1.5}>
      {s.events.map((event) => (
        <ItemCard
          key={event.id}
          name={event.name}
          onName={(name) => editEvent(event.id, (d) => void (d.name = name))}
          enabled={event.enabled}
          onToggle={(enabled) => editEvent(event.id, (d) => void (d.enabled = enabled))}
          onDelete={() => update((d) => void (d.events = d.events.filter((x) => x.id !== event.id)))}
          deleteLabel="刪除這個事件"
        >
          <FieldGrid>
            <NumField label="年齡" unit="歲" value={event.age} commitOnBlur onChange={(v) => editEvent(event.id, (d) => void (d.age = v))} />
            <NumField label="金額" unit="萬" info="eventAmount" value={event.amount} helperText="流入填正數，流出填負數" onChange={(v) => editEvent(event.id, (d) => void (d.amount = v))} />
          </FieldGrid>
          <SwitchField label="隨通膨" checked={event.inflate} onChange={(v) => editEvent(event.id, (d) => void (d.inflate = v))} />
        </ItemCard>
      ))}
      <Button
        startIcon={<Add />}
        onClick={() =>
          update((d) => void d.events.push({ id: newId(), name: '新事件', enabled: true, age: Math.ceil(startAge) + 1, amount: -100, inflate: true }))
        }
      >
        新增現金事件
      </Button>

      <Advanced label="壓力測試" note={stressNote(s.stress)}>
        <Alert severity="info" variant="outlined">
          在指定時間讓大盤跌一次，各帳戶依「與大盤相關性」承受。不需要開隨機報酬也能用。
        </Alert>
        {s.stress.map((stress) => (
          <ItemCard
            key={stress.id}
            name={stress.name}
            onName={(name) => editStress(stress.id, (d) => void (d.name = name))}
            enabled={stress.enabled}
            onToggle={(enabled) => editStress(stress.id, (d) => void (d.enabled = enabled))}
            onDelete={() => update((d) => void (d.stress = d.stress.filter((x) => x.id !== stress.id)))}
            deleteLabel="刪除這個壓力測試"
          >
            <FieldGrid>
              <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
                <FormControl>
                  <InputLabel id={`anchor-${stress.id}`}>時間基準</InputLabel>
                  <Select
                    labelId={`anchor-${stress.id}`}
                    label="時間基準"
                    value={stress.anchor}
                    onChange={(e) => editStress(stress.id, (d) => void (d.anchor = e.target.value as StressEvent['anchor']))}
                  >
                    <MenuItem value="retire">退休後第幾年</MenuItem>
                    <MenuItem value="age">指定年齡</MenuItem>
                  </Select>
                </FormControl>
                <InfoButton topic="stressAnchor" />
              </Stack>
              <NumField
                label={stress.anchor === 'retire' ? '退休後' : '年齡'}
                unit={stress.anchor === 'retire' ? '年' : '歲'}
                value={stress.age}
                commitOnBlur
                onChange={(v) => editStress(stress.id, (d) => void (d.age = v))}
              />
              <PctField label="大盤跌幅" info="stressShock" value={stress.shock} max={0} min={-100} helperText="填負數" onChange={(v) => editStress(stress.id, (d) => void (d.shock = v))} />
            </FieldGrid>
          </ItemCard>
        ))}
        <Button
          startIcon={<Add />}
          onClick={() =>
            update((d) => void d.stress.push({ id: newId(), name: '新壓力測試', enabled: true, anchor: 'retire', age: 0, shock: -0.3 }))
          }
        >
          新增壓力測試
        </Button>
      </Advanced>
    </Stack>
  );
}
