import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { Bracket, InsuranceRule, TaxTable } from '../../model/types';
import { Advanced, FieldGrid, InfoButton, NumField, PctField, SubHeading, SwitchField } from '../fields';
import { SetTimeline } from '../SetTimeline';
import { TimelineField } from '../TimelineField';
import { useEdit } from './useEdit';

function InsuranceFields(props: { title: string; rule: InsuranceRule; onChange: (rule: InsuranceRule) => void }) {
  const { title, rule, onChange } = props;
  return (
    <>
      <SubHeading info="insurance">{title}</SubHeading>
      <FieldGrid>
        <NumField label="月投保上限" unit="萬" value={rule.cap} onChange={(cap) => onChange({ ...rule, cap })} />
        <PctField label="費率" value={rule.rate} onChange={(rate) => onChange({ ...rule, rate })} />
        <PctField label="自付比例" value={rule.employeeShare} onChange={(employeeShare) => onChange({ ...rule, employeeShare })} />
      </FieldGrid>
    </>
  );
}

function BracketRows(props: { brackets: Bracket[]; onChange: (brackets: Bracket[]) => void }) {
  const { brackets, onChange } = props;
  const patch = (i: number, change: Partial<Bracket>) =>
    onChange(brackets.map((b, k) => (k === i ? { ...b, ...change } : b)));
  return (
    <Stack spacing={1}>
      {brackets.map((bracket, i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {bracket.upTo === null ? (
            <Typography variant="body2" sx={{ width: '100%' }}>
              超過以上金額
            </Typography>
          ) : (
            <NumField label="所得淨額上限" unit="萬" value={bracket.upTo} onChange={(upTo) => patch(i, { upTo })} />
          )}
          <PctField label="稅率" value={bracket.rate} onChange={(rate) => patch(i, { rate })} />
          {bracket.upTo !== null && (
            <IconButton
              size="small"
              aria-label="刪除這個級距"
              onClick={() => onChange(brackets.filter((_, k) => k !== i))}
            >
              <Close fontSize="small" />
            </IconButton>
          )}
        </Stack>
      ))}
      <Button
        size="small"
        startIcon={<Add />}
        sx={{ alignSelf: 'flex-start' }}
        onClick={() => {
          const open = brackets[brackets.length - 1];
          const previous = brackets[brackets.length - 2];
          const added = { upTo: (previous?.upTo ?? 0) + 100, rate: open.rate };
          onChange([...brackets.slice(0, -1), added, open]);
        }}
      >
        新增級距
      </Button>
    </Stack>
  );
}

export function TaxSection() {
  const { s, update, startAge, endAge } = useEdit();
  const patchTable = (value: TaxTable, change: Partial<TaxTable>) => ({ ...value, ...change });
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={s.tax.mode}
          onChange={(_, mode) => mode && update((d) => void (d.tax.mode = mode))}
        >
          <ToggleButton value="simple">簡易</ToggleButton>
          <ToggleButton value="detailed">台灣綜所稅</ToggleButton>
        </ToggleButtonGroup>
        <InfoButton topic="taxMode" />
      </Stack>
      {s.tax.mode === 'simple' ? (
        <FieldGrid>
          <TimelineField
            kind="rate"
            label="有效稅率（含勞健保）"
            info="simpleRate"
            segments={s.tax.simpleRate}
            startAge={startAge}
            endAge={endAge}
            onChange={(v) => update((d) => void (d.tax.simpleRate = v))}
          />
        </FieldGrid>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            依級距表計算綜所稅與勞健保，預設為 115 年度。
          </Typography>
          <Advanced label="級距表與勞健保" note={s.tax.tables.length > 1 ? `${s.tax.tables.length} 組` : undefined}>
            <SetTimeline
              segments={s.tax.tables}
              startAge={startAge}
              endAge={endAge}
              onChange={(v) => update((d) => void (d.tax.tables = v))}
              render={(table, patch) => (
                <Stack spacing={1.5}>
                  <SubHeading info="deductions">扣除額</SubHeading>
                  <FieldGrid>
                    <NumField label="免稅額" unit="萬" value={table.exemption} onChange={(exemption) => patch(patchTable(table, { exemption }))} />
                    <NumField label="標準扣除額" unit="萬" value={table.standardDeduction} onChange={(standardDeduction) => patch(patchTable(table, { standardDeduction }))} />
                    <NumField label="薪資扣除額" unit="萬" value={table.salaryDeduction} onChange={(salaryDeduction) => patch(patchTable(table, { salaryDeduction }))} />
                  </FieldGrid>
                  <SubHeading info="brackets">課稅級距</SubHeading>
                  <BracketRows brackets={table.brackets} onChange={(brackets) => patch(patchTable(table, { brackets }))} />
                  <InsuranceFields title="勞保" rule={table.labor} onChange={(labor) => patch(patchTable(table, { labor }))} />
                  <InsuranceFields title="健保" rule={table.nhi} onChange={(nhi) => patch(patchTable(table, { nhi }))} />
                  <SwitchField label="金額門檻隨通膨調整" info="indexed" checked={table.indexed} onChange={(indexed) => patch(patchTable(table, { indexed }))} />
                </Stack>
              )}
            />
          </Advanced>
        </>
      )}
    </Stack>
  );
}
