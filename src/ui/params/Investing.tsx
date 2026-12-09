import Add from '@mui/icons-material/Add';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { newAccount } from '../../model/defaults';
import type { Account, Allocation, RateSegment } from '../../model/types';
import { Advanced, countNote, FieldGrid, ItemCard, NumField, OptionalAgeField, PctField, rateNote, SubHeading, SwitchField } from '../fields';
import { SetTimeline } from '../SetTimeline';
import { TimelineField } from '../TimelineField';
import { useEdit } from './useEdit';

const kindLabel: Record<Account['kind'], string> = { cash: '現金', invest: '投資', pension: '勞退' };

const isSet = (segments: RateSegment[]) => segments.some((segment) => segment.value !== 0);

function accountNote(account: Account, randomOn: boolean) {
  const rates = [account.dividendYield, account.dividendTax, account.capGainTax, account.fee];
  if (randomOn) rates.push(account.volatility);
  return countNote(rates.filter(isSet).length + (account.lockedUntilAge === null ? 0 : 1));
}

export function AccountSection() {
  const { s, update, startAge, endAge } = useEdit();
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        報酬率填含股利的複合年化總報酬，未扣費用與稅。
      </Alert>
      {s.accounts.map((account) => {
        const edit = (fn: (d: Account) => void) =>
          update((d) => {
            const target = d.accounts.find((x) => x.id === account.id);
            if (target) fn(target);
          });
        const timeline = (key: 'annualReturn' | 'volatility' | 'dividendYield' | 'dividendTax' | 'capGainTax' | 'fee', label: string) => (
          <TimelineField
            kind="rate"
            label={label}
            info={key}
            segments={account[key]}
            startAge={startAge}
            endAge={endAge}
            onChange={(v) => edit((d) => void (d[key] = v))}
          />
        );
        return (
          <ItemCard
            key={account.id}
            name={account.name}
            onName={(name) => edit((d) => void (d.name = name))}
            enabled={account.enabled}
            onToggle={(enabled) => edit((d) => void (d.enabled = enabled))}
            onDelete={
              account.kind === 'invest'
                ? () =>
                    update((d) => {
                      d.accounts = d.accounts.filter((x) => x.id !== account.id);
                      for (const set of d.allocation) {
                        delete set.value.weights[account.id];
                        set.value.withdrawalOrder = set.value.withdrawalOrder.filter((id) => id !== account.id);
                      }
                    })
                : undefined
            }
            deleteLabel="刪除這個帳戶"
          >
            <Typography variant="caption" color="text.secondary">
              {kindLabel[account.kind]}帳戶
            </Typography>
            <FieldGrid>
              <NumField label="起始餘額" unit="萬" value={account.initial} onChange={(v) => edit((d) => void (d.initial = v))} />
              {timeline('annualReturn', '年報酬率')}
            </FieldGrid>
            {account.kind !== 'cash' && (
              <Advanced note={accountNote(account, s.random.enabled)}>
                <FieldGrid>
                  {account.kind === 'invest' && (
                    <NumField label="起始成本" unit="萬" info="initialBasis" value={account.initialBasis} onChange={(v) => edit((d) => void (d.initialBasis = v))} helperText="算資本利得用" />
                  )}
                  <OptionalAgeField label="鎖定到幾歲" info="lockedUntilAge" value={account.lockedUntilAge} onChange={(v) => edit((d) => void (d.lockedUntilAge = v))} helperText="空白代表不鎖定" />
                  <NumField label="與大盤相關性" info="marketCorr" value={account.marketCorr} min={-1} max={1} onChange={(v) => edit((d) => void (d.marketCorr = v))} helperText="隨機報酬與壓力測試使用" />
                  {timeline('volatility', '年波動率（隨機報酬使用）')}
                  {account.kind === 'invest' && timeline('dividendYield', '股利率')}
                  {account.kind === 'invest' && timeline('dividendTax', '股利稅率')}
                  {account.kind === 'invest' && timeline('capGainTax', '資本利得稅率')}
                  {timeline('fee', '年費用率')}
                </FieldGrid>
              </Advanced>
            )}
          </ItemCard>
        );
      })}
      <Button
        startIcon={<Add />}
        onClick={() =>
          update((d) => {
            const account = newAccount('invest', '新投資帳戶', startAge);
            d.accounts.splice(d.accounts.length - 1, 0, account);
            for (const set of d.allocation) set.value.withdrawalOrder.push(account.id);
          })
        }
      >
        新增投資帳戶
      </Button>
    </Stack>
  );
}

function OrderList(props: { order: string[]; names: Map<string, string>; onChange: (order: string[]) => void }) {
  const { order, names, onChange } = props;
  const move = (i: number, to: number) => {
    const next = [...order];
    next.splice(to, 0, next.splice(i, 1)[0]);
    onChange(next);
  };
  return (
    <Stack spacing={0.5}>
      {order.map((id, i) => (
        <Stack key={id} direction="row" sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ flexGrow: 1 }}>
            {i + 1}. {names.get(id)}
          </Typography>
          <IconButton size="small" aria-label={`${names.get(id)} 往前`} disabled={i === 0} onClick={() => move(i, i - 1)}>
            <ArrowUpward fontSize="small" />
          </IconButton>
          <IconButton size="small" aria-label={`${names.get(id)} 往後`} disabled={i === order.length - 1} onClick={() => move(i, i + 1)}>
            <ArrowDownward fontSize="small" />
          </IconButton>
        </Stack>
      ))}
    </Stack>
  );
}

export function AllocationSection() {
  const { s, update, startAge, endAge } = useEdit();
  const names = new Map(s.accounts.map((a) => [a.id, a.name]));
  const invest = s.accounts.filter((a) => a.kind === 'invest');
  return (
    <SetTimeline
      segments={s.allocation}
      startAge={startAge}
      endAge={endAge}
      onChange={(v) => update((d) => void (d.allocation = v))}
      render={(set: Allocation, patch) => {
        const total = invest.reduce((sum, a) => sum + (set.weights[a.id] ?? 0), 0);
        return (
          <Stack spacing={1.5}>
            <SubHeading info="weights">結餘投入比例</SubHeading>
            <Typography variant="caption" color="text.secondary">
              填相對比例，不是股數或金額；3 和 7 等於 30% 和 70%。
            </Typography>
            <FieldGrid>
              {invest.map((a) => (
                <NumField
                  key={a.id}
                  label={a.name}
                  value={set.weights[a.id] ?? 0}
                  min={0}
                  helperText={`實際佔 ${total > 0 ? +(((set.weights[a.id] ?? 0) / total) * 100).toFixed(1) : 0}%`}
                  onChange={(weight) => patch({ ...set, weights: { ...set.weights, [a.id]: weight } })}
                />
              ))}
            </FieldGrid>
            <Advanced
              note={[
                `緊急預備金 ${set.emergencyMonths} 個月`,
                set.prepayShare > 0 && `提前還款 ${+(set.prepayShare * 100).toFixed(1)}%`,
                set.rebalance && '每年再平衡',
              ]
                .filter(Boolean)
                .join('、')}
            >
              <FieldGrid>
                <NumField label="緊急預備金" unit="個月" info="emergencyMonths" value={set.emergencyMonths} min={0} onChange={(emergencyMonths) => patch({ ...set, emergencyMonths })} />
                <PctField label="結餘提前還款比例" info="prepayShare" value={set.prepayShare} min={0} max={100} onChange={(prepayShare) => patch({ ...set, prepayShare })} />
              </FieldGrid>
              <SwitchField label="每年再平衡" info="rebalance" checked={set.rebalance} onChange={(rebalance) => patch({ ...set, rebalance })} />
              <SubHeading info="withdrawalOrder">資金不足時的提領順序</SubHeading>
              <OrderList order={set.withdrawalOrder} names={names} onChange={(withdrawalOrder) => patch({ ...set, withdrawalOrder })} />
            </Advanced>
          </Stack>
        );
      }}
    />
  );
}

export function PensionSection() {
  const { s, update, startAge, endAge } = useEdit();
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        依「薪資類」收入計算，存入勞退專戶。專戶的餘額、報酬與鎖定年齡在「投資部位」設定。
      </Alert>
      <FieldGrid>
        <TimelineField kind="rate" label="雇主提撥率" info="employerRate" segments={s.pension.employerRate} startAge={startAge} endAge={endAge} onChange={(v) => update((d) => void (d.pension.employerRate = v))} />
      </FieldGrid>
      <Advanced note={`自提 ${rateNote(s.pension.selfRate)}`}>
        <FieldGrid>
          <TimelineField kind="rate" label="個人自提率" info="selfRate" segments={s.pension.selfRate} startAge={startAge} endAge={endAge} onChange={(v) => update((d) => void (d.pension.selfRate = v))} />
          <TimelineField kind="amount" label="月提繳工資上限" info="wageCap" segments={s.pension.wageCap} startAge={startAge} endAge={endAge} onChange={(v) => update((d) => void (d.pension.wageCap = v))} />
        </FieldGrid>
      </Advanced>
    </Stack>
  );
}
