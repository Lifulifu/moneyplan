import Box from '@mui/material/Box';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useMemo } from 'react';
import type { SimResult } from '../../engine/simulate';
import { useStore } from '../../state/store';

const money = (field: string, headerName: string, width = 104): GridColDef => ({
  field,
  headerName,
  width,
  type: 'number',
  valueFormatter: (value: number) => Math.round(value).toLocaleString('zh-TW'),
});

export function YearTable({ result, height }: { result: SimResult; height: number }) {
  const real = useStore((s) => s.real);

  const { rows, columns } = useMemo(() => {
    const positions = result.series.flatMap((s, k) =>
      s.kind === 'liquid' ? [] : [{ ...s, k }],
    );
    const rows = result.rows.map((row, i) => {
      const flow = real ? 1 / result.index[i] : 1;
      const end = real ? 1 / result.index[i + 1] : 1;
      const out: Record<string, number> = {
        id: i,
        age: Math.floor(row.age),
        income: row.grossIncome * flow,
        tax: (row.tax + row.capGainTax + row.dividendTax) * flow,
        insurance: row.insurance * flow,
        expenses: row.expenses * flow,
        holding: row.holding * flow,
        loan: (row.interest + row.principal) * flow,
        upfront: row.upfront * flow,
        events: row.events * flow,
        sale: row.saleNet * flow,
        gain: (row.investGain - row.fees) * flow,
        shortfall: row.shortfall * flow,
      };
      for (const position of positions) out[position.id] = row.balances[position.k] * end;
      return out;
    });
    const columns: GridColDef[] = [
      { field: 'age', headerName: '年齡', width: 72, type: 'number' },
      money('income', '稅前收入'),
      money('tax', '稅'),
      money('insurance', '勞健保'),
      money('expenses', '開銷'),
      money('holding', '房屋持有'),
      money('loan', '房貸還款'),
      money('upfront', '購屋支出'),
      money('events', '一次性事件', 110),
      money('sale', '賣房淨額'),
      money('gain', '投資損益'),
      money('shortfall', '資金缺口'),
      ...positions.map((p) => money(p.id, `${p.name}（年底）`, 132)),
    ];
    return { rows, columns };
  }, [result, real]);

  return (
    <Box sx={{ height, minWidth: 0 }}>
      <DataGrid
        rows={rows}
        columns={columns}
        density="compact"
        showToolbar
        disableRowSelectionOnClick
        hideFooter
        label={`逐年明細（萬元，${real ? '今天幣值' : '名目'}）`}
      />
    </Box>
  );
}
