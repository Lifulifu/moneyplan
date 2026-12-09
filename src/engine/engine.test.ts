import { describe, expect, it } from 'vitest';
import { amount, defaultScenario, newAccount, rate, taxTable115 } from '../model/defaults';
import { migrateScenario } from '../model/migrate';
import { exportSchema } from '../model/schema';
import type { Property, Scenario } from '../model/types';
import { baselineScenario, changedItems } from './active';
import { compile } from './compile';
import { monteCarlo } from './montecarlo';
import { runPath, type YearRow } from './path';
import { Rng } from './rng';
import { simulate } from './simulate';
import { annualIncomeTax, annualInsurance } from './tax';
import { amountAt, rateAt, sortByAge } from './timeline';

const AGE = 30;

// 對應 fi.py 的單人情境：一個投資帳戶，房貸一年後開始，頭期款由外部資金支付。
function goldenScenario(expenses: number, inflation = 0.02): Scenario {
  const cash = { ...newAccount('cash', '現金', AGE), annualReturn: rate(0, AGE) };
  const fund = {
    ...newAccount('invest', '大盤', AGE),
    initial: 1000,
    initialBasis: 1000,
    annualReturn: rate(0.07, AGE),
  };
  const pension = { ...newAccount('pension', '勞退', AGE), annualReturn: rate(0, AGE) };
  const base = defaultScenario(new Date(2026, 0, 1));
  return {
    ...base,
    basics: { ...base.basics, endAge: 110, inflation: rate(inflation, AGE), payoffLoan: true },
    incomes: [
      { id: 'pay', name: '薪資', enabled: true, amount: [amount(300, AGE)], taxable: true, insured: true, stopsAtRetirement: true },
    ],
    expenses: [{ id: 'life', name: '生活', enabled: true, amount: [amount(expenses, AGE)] }],
    tax: { mode: 'detailed', simpleRate: rate(0), tables: [{ fromAge: AGE, value: taxTable115() }] },
    accounts: [cash, fund, pension],
    allocation: [
      {
        fromAge: AGE,
        value: {
          emergencyMonths: 0,
          prepayShare: 0,
          weights: { [fund.id]: 1 },
          withdrawalOrder: [cash.id, fund.id, pension.id],
          rebalance: false,
        },
      },
    ],
    properties: [house({ buyAge: AGE + 1 })],
    pension: { employerRate: rate(0), selfRate: rate(0), wageCap: [amount(15, AGE)] },
    events: [{ id: 'gift', name: '頭期款', enabled: true, age: AGE + 1, amount: 1000, inflate: false }],
    stress: [],
  };
}

function house(patch: Partial<Property> = {}): Property {
  return {
    id: 'house',
    name: '房',
    enabled: true,
    buyAge: AGE + 1,
    price: 3000,
    downPayment: 1000,
    inflatePrice: false,
    closingCostRate: 0,
    appreciation: rate(0),
    holdingCost: [amount(0, AGE)],
    sellAge: null,
    sellCostRate: 0,
    sellTaxRate: 0,
    loan: { rate: rate(0.023), years: 30, graceYears: 0, method: 'annuity', prepayments: [] },
    ...patch,
  };
}

describe('項目開關', () => {
  const base = () => defaultScenario(new Date(2026, 0, 1));
  const same = (a: Scenario, b: Scenario) => {
    const strip = (r: ReturnType<typeof simulate>) => ({ ...r });
    expect(strip(simulate(a))).toEqual(strip(simulate(b)));
  };

  it('關閉收入、開銷、事件的結果和刪除完全相同', () => {
    const off = base();
    off.incomes[1].enabled = false;
    off.expenses[1].enabled = false;
    off.events[0].enabled = false;
    const gone = structuredClone(off);
    gone.incomes.splice(1, 1);
    gone.expenses.splice(1, 1);
    gone.events.splice(0, 1);
    same(off, gone);
  });

  it('關閉投資帳戶的結果和刪除完全相同，投入比例由其他帳戶分攤', () => {
    const off = base();
    off.accounts[1].enabled = false;
    const gone = structuredClone(off);
    gone.accounts.splice(1, 1);
    same(off, gone);
    expect(simulate(off).series.some((x) => x.id === off.accounts[1].id)).toBe(false);
  });

  it('關閉房產的結果和刪除完全相同，提前還款也可以單獨關閉', () => {
    const off = base();
    off.properties[0].enabled = false;
    const gone = structuredClone(off);
    gone.properties.splice(0, 1);
    same(off, gone);

    const prepay = base();
    prepay.properties[0].loan.prepayments = [{ id: 'p', enabled: false, age: 45, amount: 300 }];
    const none = structuredClone(prepay);
    none.properties[0].loan.prepayments = [];
    same(prepay, none);
  });

  it('關閉勞退專戶時不再提撥，自提也不會憑空消失', () => {
    const s = base();
    s.pension.selfRate = rate(0.06, AGE);
    const off = structuredClone(s);
    off.accounts[4].enabled = false;
    const r = simulate(off);
    expect(r.rows[0].employerPension).toBe(0);
    expect(r.rows[0].selfPension).toBe(0);
    expect(simulate(s).rows[0].selfPension).toBeGreaterThan(0);
  });

  it('關閉現金帳戶只把起始餘額歸零，資金仍能流動', () => {
    const off = base();
    off.accounts[0].enabled = false;
    const r = simulate(off);
    expect(r.values[0][0]).toBe(0);
    expect(r.series[0].kind).toBe('account');
    expect(r.depletedAge).toBeNull();
  });

  it('全部投資帳戶關閉時，結餘留在現金', () => {
    const s = base();
    s.accounts.forEach((a) => {
      if (a.kind === 'invest') a.enabled = false;
    });
    s.basics = { ...s.basics, retireMode: 'fixed', retireAge: 65 };
    const r = simulate(s);
    expect(r.values[0][35]).toBeGreaterThan(r.values[0][0]);
  });

  it('基準是全部計入且壓力測試關閉，並列出被調整的項目', () => {
    const clean = base();
    expect(changedItems(clean)).toEqual([]);
    const s = structuredClone(clean);
    s.expenses[0].enabled = false;
    s.stress[0].enabled = true;
    expect(changedItems(s)).toEqual(['生活', '壓力測試：退休第一年大跌']);
    const baseline = baselineScenario(s);
    expect(changedItems(baseline)).toEqual([]);
    same(baseline, clean);
  });

  it('隨機模擬同樣排除關閉的項目', { timeout: 30000 }, () => {
    const off = base();
    off.random = { ...off.random, enabled: true, paths: 100 };
    off.incomes[1].enabled = false;
    const gone = structuredClone(off);
    gone.incomes.splice(1, 1);
    expect({ ...monteCarlo(off), elapsedMs: 0 }).toEqual({ ...monteCarlo(gone), elapsedMs: 0 });
  });
});

describe('情境格式', () => {
  const stripEnabled = <T extends { enabled: boolean }>(items: T[]) =>
    items.map(({ enabled: _enabled, ...item }) => item);
  const v2 = () => {
    const s = defaultScenario(new Date(2026, 0, 1));
    return {
      ...s,
      version: 2,
      incomes: stripEnabled(s.incomes),
      expenses: stripEnabled(s.expenses),
      accounts: stripEnabled(s.accounts),
      events: stripEnabled(s.events),
      properties: stripEnabled(s.properties).map((property) => ({
        ...property,
        loan: { ...property.loan, prepayments: [{ id: 'p', age: 40, amount: 100 }] },
      })),
    };
  };
  const v1 = (retireMode: string, payoffLoan: boolean) => {
    const { basics, ...rest } = v2();
    const { payoffLoan: _moved, ...oldBasics } = basics;
    return {
      ...rest,
      version: 1,
      basics: { ...oldBasics, retireMode },
      fi: { withdrawalRate: rate(0.03), payoffLoan, loanDiscountRate: 0.05 },
    };
  };

  it('v1 情境升級後可通過驗證，輸入資料不變', () => {
    const old = v1('withdrawal', false);
    const [next] = exportSchema.parse([migrateScenario(old)]);
    expect(next.version).toBe(3);
    expect(next.basics.retireMode).toBe('cashflow');
    expect(next.basics.payoffLoan).toBe(false);
    expect('fi' in next).toBe(false);
    expect(stripEnabled(next.accounts)).toEqual(old.accounts);
    expect(stripEnabled(next.incomes)).toEqual(old.incomes);
    expect(next.accounts.every((a) => a.enabled)).toBe(true);
  });

  it('v2 情境升級後所有項目都計入，壓力測試的開關不變', () => {
    const old = v2();
    old.stress[0].enabled = true;
    const [next] = exportSchema.parse([migrateScenario(old)]);
    expect(next.incomes.every((x) => x.enabled)).toBe(true);
    expect(next.properties[0].loan.prepayments[0].enabled).toBe(true);
    expect(next.stress.map((x) => x.enabled)).toEqual([true, false]);
  });

  it('固定年齡退休的設定維持不變，新格式不會被再次改動', () => {
    const next = migrateScenario(v1('fixed', true)) as Scenario;
    expect(next.basics.retireMode).toBe('fixed');
    expect(migrateScenario(next)).toBe(next);
  });

  it('預設情境可通過匯入驗證，JSON 來回後內容不變', () => {
    const s = defaultScenario(new Date(2026, 0, 1));
    expect(exportSchema.parse(JSON.parse(JSON.stringify([s])))[0]).toEqual(s);
  });

  it('壞檔案會被拒絕', () => {
    expect(exportSchema.safeParse([{ a: 1 }]).success).toBe(false);
  });

  it('各時段的配置是獨立陣列，改一段不影響另一段', () => {
    const s = structuredClone(defaultScenario(new Date(2026, 0, 1)));
    s.allocation[0].value.withdrawalOrder.push('x');
    expect(s.allocation[1].value.withdrawalOrder).not.toContain('x');
  });
});

describe('時段參數', () => {
  it('取到年齡所屬的時段，早於第一段時沿用第一段', () => {
    const t = sortByAge([{ fromAge: 40, value: 2 }, { fromAge: 30, value: 1 }]);
    expect(rateAt(t, 25)).toBe(1);
    expect(rateAt(t, 39.9)).toBe(1);
    expect(rateAt(t, 40)).toBe(2);
  });

  it('金額依段內成長與通膨調整', () => {
    const t = [amount(100, 30, 0.1, true), amount(100, 40, 0, false)];
    expect(amountAt(t, 32, 1.5)).toBeCloseTo(100 * 1.21 * 1.5);
    expect(amountAt(t, 45, 1.5)).toBeCloseTo(100);
  });
});

describe('稅與保險', () => {
  it('年薪 300 萬的稅額與勞健保和 fi.py 相同', () => {
    const table = taxTable115();
    expect(annualIncomeTax(table, 1, 300, 300)).toBeCloseTo(35.41, 6);
    expect(annualInsurance(table, 1, 300)).toBeCloseTo(6.027, 6);
  });

  it('門檻隨通膨調整時，所得等比增加則實質稅額不變', () => {
    const table = taxTable115();
    expect(annualIncomeTax(table, 2, 600, 600)).toBeCloseTo(70.82, 6);
    expect(annualInsurance(table, 2, 600)).toBeCloseTo(12.054, 6);
  });
});

describe('房貸', () => {
  const scenario = (patch: Partial<Property['loan']>, property: Partial<Property> = {}): Scenario => {
    const s = goldenScenario(60, 0);
    const base = house({ buyAge: AGE, ...property });
    s.properties = [{ ...base, loan: { ...base.loan, ...patch } }];
    s.events = [];
    s.basics.endAge = AGE + 35;
    s.accounts[1].initial = 5000;
    s.accounts[1].initialBasis = 5000;
    return s;
  };

  const debtBySnapshot = (s: Scenario) => {
    const r = simulate(s, null);
    return r.values[r.series.findIndex((x) => x.kind === 'loan')].map((v) => -v);
  };

  it('本息攤還的月付額與公式相同，且到期還清', () => {
    const s = scenario({});
    const rows: YearRow[] = [];
    runPath(compile(s), { retireMonth: null, rows });
    expect((rows[0].interest + rows[0].principal) / 12).toBeCloseTo(7.696025811560499, 6);
    const debt = debtBySnapshot(s);
    expect(debt[30]).toBeCloseTo(0, 6);
  });

  it('本金攤還每期還相同本金', () => {
    const debt = debtBySnapshot(scenario({ method: 'principal' }));
    expect(debt[1]).toBeCloseTo(2000 * (29 / 30), 6);
    expect(debt[30]).toBeCloseTo(0, 6);
  });

  it('寬限期只付利息，寬限期後仍在原年限內還清', () => {
    const s = scenario({ graceYears: 3 });
    const debt = debtBySnapshot(s);
    expect(debt[3]).toBeCloseTo(2000, 6);
    expect(debt[4]).toBeLessThan(2000);
    expect(debt[30]).toBeCloseTo(0, 6);
  });

  it('機動利率與提前還款都會重算月付並如期還清', () => {
    const debt = debtBySnapshot(
      scenario({
        rate: [{ fromAge: AGE, value: 0.02 }, { fromAge: AGE + 10, value: 0.04 }],
        prepayments: [{ id: 'p', enabled: true, age: AGE + 5, amount: 300 }],
      }),
    );
    expect(debt[29]).toBeGreaterThan(0);
    expect(debt[30]).toBeCloseTo(0, 6);
  });

  it('賣房時償還餘額，並扣交易成本與增值稅', () => {
    const s = scenario({}, { sellAge: AGE + 10, appreciation: rate(0.03), sellCostRate: 0.04, sellTaxRate: 0.1 });
    const r = simulate(s, null);
    const house = r.values[r.series.findIndex((x) => x.kind === 'property')];
    const debt = -r.values[r.series.findIndex((x) => x.kind === 'loan')][10];
    expect(house[10]).toBeGreaterThan(3000);
    expect(house[11]).toBe(0);
    expect(r.rows[10].saleNet).toBeCloseTo(house[10] * 0.96 - debt - (house[10] - 3000) * 0.1, 6);
  });
});

describe('和 fi.py 交叉比對', () => {
  // 預期值依 fi.py 的逐月迴圈算出：單人、年薪 300 萬、年開銷 60 萬、起始資產 1000 萬。
  const cases = [
    { inflation: 0.02, month: 60, assets: 2213.4205, balance: 1805.9888 },
    { inflation: 0.02, month: 120, assets: 3918.8395, balance: 1537.0031 },
    { inflation: 0, month: 60, assets: 2157.5899, balance: 1805.9888 },
    { inflation: 0, month: 120, assets: 3656.2783, balance: 1537.0031 },
  ];
  for (const { inflation, month, assets, balance } of cases) {
    it(`通膨 ${inflation * 100}%，第 ${month} 個月`, () => {
      const c = compile(goldenScenario(60, inflation));
      const buffer = new Float64Array(c.series.length * c.snapMonths.length);
      runPath(c, { retireMonth: null, snapshots: buffer });
      const at = (month / 12) * c.series.length;
      expect(-buffer[at + c.seriesIdx.loan]).toBeCloseTo(balance, 3);
      // 引擎先入帳再計息，fi.py 反過來，所以資產會略高一些。
      const ratio = buffer[at + c.seriesIdx.liquid] / assets;
      expect(ratio).toBeGreaterThanOrEqual(1);
      expect(ratio).toBeLessThan(1.006);
    });
  }
});

describe('會計恆等式', () => {
  for (const [name, patch] of [
    ['預設情境', (s: Scenario) => s],
    ['自動提前還款與賣房', (s: Scenario) => {
      s.allocation.forEach((a) => (a.value.prepayShare = 0.3));
      s.properties[0].sellAge = 70;
      return s;
    }],
    ['資本利得稅與大跌', (s: Scenario) => {
      s.accounts.forEach((a) => (a.capGainTax = rate(0.2)));
      s.stress.forEach((x) => (x.enabled = true));
      return s;
    }],
  ] as const) {
    it(`${name}：每年金融資產變動等於現金流加投資損益`, () => {
      const s = patch(defaultScenario(new Date(2026, 0, 1)));
      const r = simulate(s);
      const accounts = r.series.flatMap((x, i) => (x.kind === 'account' ? [i] : []));
      const sum = (at: number) => accounts.reduce((total, k) => total + r.values[k][at], 0);
      r.rows.forEach((row, i) => {
        const flow =
          row.grossIncome - row.tax - row.insurance + row.employerPension - row.expenses - row.holding -
          row.interest - row.principal - row.upfront + row.events + row.saleNet + row.investGain -
          row.dividendTax - row.fees - row.capGainTax + row.shortfall;
        expect(sum(i + 1) - sum(i)).toBeCloseTo(flow, 5);
      });
    });
  }
});

describe('財富自由', () => {
  const s = defaultScenario(new Date(2026, 0, 1));

  it('現金流法找到的是剛好撐得到終點的退休月份', () => {
    const c = compile(s);
    const r = simulate(s);
    const month = Math.round((r.cashflowAge! - c.startAge) * 12);
    expect(runPath(c, { retireMonth: month }).depletedMonth).toBeNull();
    expect(runPath(c, { retireMonth: month - 1 }).depletedMonth).not.toBeNull();
  });

  it('退休後工作收入歸零，非工作收入照領', () => {
    const r = simulate({ ...s, basics: { ...s.basics, retireMode: 'fixed', retireAge: 50 } });
    expect(r.retireAge).toBe(50);
    expect(r.rows[25].grossIncome).toBe(0);
    expect(r.rows[36].grossIncome).toBeGreaterThan(0);
  });

  it('資金不足時標出用盡年齡且資產不為負', () => {
    const r = simulate({ ...s, basics: { ...s.basics, retireMode: 'fixed', retireAge: 31 } });
    expect(r.depletedAge).not.toBeNull();
    expect(r.shortfall).toBeGreaterThan(0);
    r.series.forEach((x, k) => {
      if (x.kind === 'account') expect(Math.min(...r.values[k])).toBeGreaterThanOrEqual(-1e-6);
    });
  });

  it('退休大跌只在指定的退休後年份發生', () => {
    const on = structuredClone(s);
    on.stress.forEach((x) => (x.enabled = true));
    on.basics.retireMode = 'fixed';
    on.basics.retireAge = 50;
    const off = { ...s, basics: on.basics };
    const a = simulate(on);
    const b = simulate(off);
    const net = (r: typeof a) => r.values[r.series.findIndex((x) => x.id === 'netWorth')];
    expect(net(a)[20]).toBeCloseTo(net(b)[20], 6);
    expect(net(a)[21]).toBeLessThan(net(b)[21]);
  });
});

describe('隨機模擬', { timeout: 30000 }, () => {
  const base = defaultScenario(new Date(2026, 0, 1));
  const small = (patch: Partial<Scenario['random']> = {}): Scenario => ({
    ...base,
    random: { ...base.random, enabled: true, paths: 200, ...patch },
  });

  it('常態亂數的平均為 0、標準差為 1', () => {
    const rng = new Rng(7);
    const xs = Array.from({ length: 200000 }, () => rng.normal());
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.01);
    expect(Math.abs(sd - 1)).toBeLessThan(0.01);
  });

  it('同一個種子結果相同，換種子結果不同', () => {
    const a = monteCarlo(small());
    const b = monteCarlo(small());
    const c = monteCarlo(small({ seed: 2 }));
    expect({ ...a, elapsedMs: 0 }).toEqual({ ...b, elapsedMs: 0 });
    expect(a.bands.netWorth.mid.at(-1)).not.toBe(c.bands.netWorth.mid.at(-1));
  });

  it('波動全為 0 時，所有路徑都等於固定路徑', () => {
    const s = small({ paths: 20 });
    s.accounts = s.accounts.map((a) => ({ ...a, volatility: rate(0) }));
    s.basics = { ...s.basics, retireMode: 'fixed', retireAge: 55 };
    const mc = monteCarlo(s);
    const fixed = simulate(s);
    const net = fixed.values[fixed.series.findIndex((x) => x.id === 'netWorth')];
    const rel = (x: number, y: number) => Math.abs(x / y - 1);
    expect(rel(mc.bands.netWorth.low.at(-1)!, net.at(-1)!)).toBeLessThan(1e-9);
    expect(rel(mc.bands.netWorth.high.at(-1)!, net.at(-1)!)).toBeLessThan(1e-9);
  });

  it('單一帳戶的中位成長接近設定的複合年化報酬', () => {
    const s = goldenScenario(60);
    s.incomes = [];
    s.expenses = [];
    s.properties = [];
    s.events = [];
    s.basics.endAge = 50;
    s.accounts[1].volatility = rate(0.17);
    s.random = { ...s.random, enabled: true, paths: 3000 };
    const mc = monteCarlo(s);
    expect(mc.bands.netWorth.mid.at(-1)! / (1000 * 1.07 ** 20)).toBeCloseTo(1, 0);
    expect(mc.bands.netWorth.low.at(-1)!).toBeLessThan(mc.bands.netWorth.mid.at(-1)!);
    expect(mc.bands.netWorth.mid.at(-1)!).toBeLessThan(mc.bands.netWorth.high.at(-1)!);
  });

  it('退休越晚成功率不會下降太多', () => {
    const { sweep } = monteCarlo(small());
    expect(sweep[0].success).toBeLessThan(0.05);
    expect(sweep.at(-1)!.success).toBeGreaterThan(0.95);
    sweep.slice(1).forEach((point, i) => expect(point.success).toBeGreaterThanOrEqual(sweep[i].success - 0.03));
  });
});
