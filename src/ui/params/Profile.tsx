import Add from '@mui/icons-material/Add';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { amount, newId } from '../../model/defaults';
import type { RetireMode } from '../../model/types';
import { Advanced, FieldGrid, InfoButton, ItemCard, NumField, rateNote, SwitchField } from '../fields';
import { TimelineField } from '../TimelineField';
import { useEdit } from './useEdit';

export function BasicsSection() {
  const { s, update, startAge, endAge } = useEdit();
  const b = s.basics;
  return (
    <Stack spacing={2}>
      <TextField label="情境名稱" value={s.name} onChange={(e) => update((d) => void (d.name = e.target.value))} />
      <FieldGrid>
        <NumField label="出生年" value={b.birthYear} commitOnBlur onChange={(v) => update((d) => void (d.basics.birthYear = v))} />
        <NumField label="出生月" value={b.birthMonth} min={1} max={12} commitOnBlur onChange={(v) => update((d) => void (d.basics.birthMonth = v))} />
        <NumField label="模擬到幾歲" unit="歲" value={b.endAge} min={startAge + 1} max={120} commitOnBlur onChange={(v) => update((d) => void (d.basics.endAge = v))} />
      </FieldGrid>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <FormControl>
          <InputLabel id="retire-mode">退休方式</InputLabel>
          <Select
            labelId="retire-mode"
            label="退休方式"
            value={b.retireMode}
            onChange={(e) => update((d) => void (d.basics.retireMode = e.target.value as RetireMode))}
          >
            <MenuItem value="cashflow">現金流撐得到終點就退休</MenuItem>
            <MenuItem value="fixed">固定年齡退休</MenuItem>
          </Select>
        </FormControl>
        <InfoButton topic="retireMode" />
      </Stack>
      {b.retireMode === 'fixed' && (
        <NumField label="退休年齡" unit="歲" value={b.retireAge} commitOnBlur onChange={(v) => update((d) => void (d.basics.retireAge = v))} />
      )}
      <SwitchField label="退休時還清房貸" info="payoffLoan" checked={b.payoffLoan} onChange={(v) => update((d) => void (d.basics.payoffLoan = v))} />
      <Advanced note={`通膨 ${rateNote(b.inflation)}`}>
        <FieldGrid>
          <NumField label="模擬起始年" value={b.startYear} commitOnBlur onChange={(v) => update((d) => void (d.basics.startYear = v))} />
          <NumField label="模擬起始月" value={b.startMonth} min={1} max={12} commitOnBlur onChange={(v) => update((d) => void (d.basics.startMonth = v))} />
          <TimelineField
            kind="rate"
            label="通膨率"
            info="inflation"
            segments={b.inflation}
            startAge={startAge}
            endAge={endAge}
            onChange={(v) => update((d) => void (d.basics.inflation = v))}
          />
        </FieldGrid>
      </Advanced>
    </Stack>
  );
}

export function IncomeSection() {
  const { s, update, startAge, endAge } = useEdit();
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        金額是全年稅前、今天幣值。「年成長」是通膨以外的實質成長。
      </Alert>
      {s.incomes.map((income) => {
        const edit = (fn: (d: typeof income) => void) =>
          update((d) => {
            const target = d.incomes.find((x) => x.id === income.id);
            if (target) fn(target);
          });
        return (
          <ItemCard
            key={income.id}
            name={income.name}
            onName={(name) => edit((d) => void (d.name = name))}
            enabled={income.enabled}
            onToggle={(enabled) => edit((d) => void (d.enabled = enabled))}
            onDelete={() => update((d) => void (d.incomes = d.incomes.filter((x) => x.id !== income.id)))}
            deleteLabel="刪除這筆收入"
          >
            <FieldGrid>
              <TimelineField
                kind="amount"
                label="年收入"
                info="amount"
                segments={income.amount}
                startAge={startAge}
                endAge={endAge}
                onChange={(v) => edit((d) => void (d.amount = v))}
              />
            </FieldGrid>
            <Advanced
              note={
                [income.taxable && '要課稅', income.insured && '薪資類', income.stopsAtRetirement && '退休後停止']
                  .filter(Boolean)
                  .join('、') || undefined
              }
            >
              <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                <SwitchField label="要課稅" info="taxable" checked={income.taxable} onChange={(v) => edit((d) => void (d.taxable = v))} />
                <SwitchField label="薪資類（計勞健保、勞退）" info="insured" checked={income.insured} onChange={(v) => edit((d) => void (d.insured = v))} />
                <SwitchField label="退休後停止" info="stopsAtRetirement" checked={income.stopsAtRetirement} onChange={(v) => edit((d) => void (d.stopsAtRetirement = v))} />
              </Stack>
            </Advanced>
          </ItemCard>
        );
      })}
      <Button
        startIcon={<Add />}
        onClick={() =>
          update((d) =>
            void d.incomes.push({
              id: newId(),
              name: '新收入',
              enabled: true,
              amount: [amount(0, startAge)],
              taxable: true,
              insured: false,
              stopsAtRetirement: true,
            }),
          )
        }
      >
        新增收入
      </Button>
    </Stack>
  );
}

export function ExpenseSection() {
  const { s, update, startAge, endAge } = useEdit();
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        金額是全年、今天幣值。房貸與房屋持有成本在「房產與房貸」設定，這裡不用重複。
      </Alert>
      {s.expenses.map((expense) => {
        const edit = (fn: (d: typeof expense) => void) =>
          update((d) => {
            const target = d.expenses.find((x) => x.id === expense.id);
            if (target) fn(target);
          });
        return (
          <ItemCard
            key={expense.id}
            name={expense.name}
            onName={(name) => edit((d) => void (d.name = name))}
            enabled={expense.enabled}
            onToggle={(enabled) => edit((d) => void (d.enabled = enabled))}
            onDelete={() => update((d) => void (d.expenses = d.expenses.filter((x) => x.id !== expense.id)))}
            deleteLabel="刪除這類開銷"
          >
            <FieldGrid>
              <TimelineField
                kind="amount"
                label="年開銷"
                info="amount"
                segments={expense.amount}
                startAge={startAge}
                endAge={endAge}
                onChange={(v) => edit((d) => void (d.amount = v))}
              />
            </FieldGrid>
          </ItemCard>
        );
      })}
      <Button
        startIcon={<Add />}
        onClick={() =>
          update((d) => void d.expenses.push({ id: newId(), name: '新開銷', enabled: true, amount: [amount(0, startAge)] }))
        }
      >
        新增開銷
      </Button>
    </Stack>
  );
}
