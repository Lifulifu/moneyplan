import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import { amount, newId, rate } from '../../model/defaults';
import type { Property } from '../../model/types';
import { Advanced, countNote, FieldGrid, InfoButton, ItemCard, NumField, OptionalAgeField, PctField, SubHeading, SwitchField, VisibilityToggle } from '../fields';
import { TimelineField } from '../TimelineField';
import { useEdit } from './useEdit';

function propertyNote(property: Property) {
  const { loan } = property;
  const set = [
    property.closingCostRate !== 0,
    property.appreciation.some((segment) => segment.value !== 0),
    property.holdingCost.some((segment) => segment.value !== 0),
    property.sellAge !== null,
    loan.graceYears !== 0,
    loan.method !== 'annuity',
    loan.prepayments.length > 0,
  ];
  return countNote(set.filter(Boolean).length);
}

export function PropertySection() {
  const { s, update, startAge, endAge } = useEdit();
  return (
    <Stack spacing={1.5}>
      <Alert severity="info" variant="outlined">
        已持有的房子：買入年齡填現在或更早，總價填現值，頭期款填「總價減貸款餘額」，貸款年限填剩餘年限。
      </Alert>
      {s.properties.map((property) => {
        const edit = (fn: (d: Property) => void) =>
          update((d) => {
            const target = d.properties.find((x) => x.id === property.id);
            if (target) fn(target);
          });
        const loan = property.loan;
        return (
          <ItemCard
            key={property.id}
            name={property.name}
            onName={(name) => edit((d) => void (d.name = name))}
            enabled={property.enabled}
            onToggle={(enabled) => edit((d) => void (d.enabled = enabled))}
            onDelete={() => update((d) => void (d.properties = d.properties.filter((x) => x.id !== property.id)))}
            deleteLabel="刪除這間房"
          >
            <FieldGrid>
              <NumField label="買入年齡" unit="歲" info="buyAge" value={property.buyAge} commitOnBlur onChange={(v) => edit((d) => void (d.buyAge = v))} />
              <NumField label="總價" unit="萬" value={property.price} min={0} onChange={(v) => edit((d) => void (d.price = v))} />
              <NumField label="頭期款" unit="萬" value={property.downPayment} min={0} onChange={(v) => edit((d) => void (d.downPayment = v))} />
              <NumField label="房貸年限" unit="年" value={loan.years} min={1} max={50} commitOnBlur onChange={(v) => edit((d) => void (d.loan.years = v))} />
              <TimelineField kind="rate" label="貸款利率" info="loanRate" segments={loan.rate} startAge={startAge} endAge={endAge} onChange={(v) => edit((d) => void (d.loan.rate = v))} />
            </FieldGrid>
            <Advanced note={propertyNote(property)}>
              <FieldGrid>
                <PctField label="買入交易成本" info="closingCost" value={property.closingCostRate} onChange={(v) => edit((d) => void (d.closingCostRate = v))} />
                <TimelineField kind="rate" label="房價年增值率" info="appreciation" segments={property.appreciation} startAge={startAge} endAge={endAge} onChange={(v) => edit((d) => void (d.appreciation = v))} />
                <TimelineField kind="amount" label="年持有成本（稅、管理費、修繕）" info="holdingCost" segments={property.holdingCost} startAge={startAge} endAge={endAge} onChange={(v) => edit((d) => void (d.holdingCost = v))} />
              </FieldGrid>
              <SwitchField label="總價與頭期款隨通膨到買入當年" info="inflatePrice" checked={property.inflatePrice} onChange={(v) => edit((d) => void (d.inflatePrice = v))} />
              <SubHeading info="sellTerms">賣出</SubHeading>
              <FieldGrid>
                <OptionalAgeField label="賣出年齡" value={property.sellAge} onChange={(v) => edit((d) => void (d.sellAge = v))} helperText="空白代表不賣" />
                <PctField label="賣出交易成本" value={property.sellCostRate} onChange={(v) => edit((d) => void (d.sellCostRate = v))} />
                <PctField label="增值稅率" value={property.sellTaxRate} onChange={(v) => edit((d) => void (d.sellTaxRate = v))} />
              </FieldGrid>
              <SubHeading>房貸細項</SubHeading>
              <FieldGrid>
                <NumField label="寬限期" unit="年" info="graceYears" value={loan.graceYears} min={0} commitOnBlur onChange={(v) => edit((d) => void (d.loan.graceYears = v))} />
                <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center' }}>
                  <FormControl>
                    <InputLabel id={`method-${property.id}`}>還款方式</InputLabel>
                    <Select
                      labelId={`method-${property.id}`}
                      label="還款方式"
                      value={loan.method}
                      onChange={(e) => edit((d) => void (d.loan.method = e.target.value as Property['loan']['method']))}
                    >
                      <MenuItem value="annuity">本息攤還</MenuItem>
                      <MenuItem value="principal">本金攤還</MenuItem>
                    </Select>
                  </FormControl>
                  <InfoButton topic="loanMethod" />
                </Stack>
              </FieldGrid>
              {loan.prepayments.map((item) => (
                <Stack key={item.id} direction="row" spacing={1} sx={{ alignItems: 'center', opacity: item.enabled ? 1 : 0.6 }}>
                  <NumField
                    label="提前還款年齡"
                    unit="歲"
                    value={item.age}
                    commitOnBlur
                    onChange={(v) =>
                      edit((d) => {
                        const target = d.loan.prepayments.find((x) => x.id === item.id);
                        if (target) target.age = v;
                      })
                    }
                  />
                  <NumField
                    label="金額"
                    unit="萬"
                    value={item.amount}
                    min={0}
                    onChange={(v) =>
                      edit((d) => {
                        const target = d.loan.prepayments.find((x) => x.id === item.id);
                        if (target) target.amount = v;
                      })
                    }
                  />
                  <VisibilityToggle
                    name="這筆提前還款"
                    enabled={item.enabled}
                    onChange={(enabled) =>
                      edit((d) => {
                        const target = d.loan.prepayments.find((x) => x.id === item.id);
                        if (target) target.enabled = enabled;
                      })
                    }
                  />
                  <IconButton
                    size="small"
                    aria-label="刪除這筆提前還款"
                    onClick={() => edit((d) => void (d.loan.prepayments = d.loan.prepayments.filter((x) => x.id !== item.id)))}
                  >
                    <Close fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
              <Stack direction="row" sx={{ alignItems: 'center' }}>
                <Button
                  size="small"
                  startIcon={<Add />}
                  onClick={() =>
                    edit((d) => void d.loan.prepayments.push({ id: newId(), enabled: true, age: Math.ceil(property.buyAge) + 5, amount: 100 }))
                  }
                >
                  新增提前還款
                </Button>
                <InfoButton topic="prepayment" />
              </Stack>
            </Advanced>
          </ItemCard>
        );
      })}
      <Button
        startIcon={<Add />}
        onClick={() =>
          update((d) =>
            void d.properties.push({
              id: newId(),
              name: '新房產',
              enabled: true,
              buyAge: Math.ceil(startAge) + 5,
              price: 2000,
              downPayment: 500,
              inflatePrice: true,
              closingCostRate: 0.03,
              appreciation: rate(0.02, startAge),
              holdingCost: [amount(5, startAge)],
              sellAge: null,
              sellCostRate: 0.04,
              sellTaxRate: 0.1,
              loan: { rate: rate(0.023, startAge), years: 30, graceYears: 0, method: 'annuity', prepayments: [] },
            }),
          )
        }
      >
        新增房產
      </Button>
    </Stack>
  );
}
