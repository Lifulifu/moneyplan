import type {
  Account,
  Allocation,
  AmountSegment,
  RateSegment,
  Scenario,
  TaxTable,
} from './types';

export const newId = () => Math.random().toString(36).slice(2, 10);

export const rate = (value: number, fromAge = 0): RateSegment[] => [{ fromAge, value }];

export const amount = (value: number, fromAge: number, growth = 0, inflate = true): AmountSegment => ({
  fromAge,
  value,
  growth,
  inflate,
});

// 115 年度綜所稅與勞健保
export const taxTable115 = (): TaxTable => ({
  exemption: 10.1,
  standardDeduction: 13.6,
  salaryDeduction: 22.7,
  brackets: [
    { upTo: 61, rate: 0.05 },
    { upTo: 138, rate: 0.12 },
    { upTo: 277, rate: 0.2 },
    { upTo: 519, rate: 0.3 },
    { upTo: null, rate: 0.4 },
  ],
  labor: { cap: 4.58, rate: 0.125, employeeShare: 0.2 },
  nhi: { cap: 31.3, rate: 0.0517, employeeShare: 0.3 },
  indexed: true,
});

export function newAccount(kind: Account['kind'], name: string, fromAge: number): Account {
  return {
    id: newId(),
    name,
    enabled: true,
    kind,
    initial: 0,
    initialBasis: 0,
    annualReturn: rate(kind === 'cash' ? 0.01 : 0.07, fromAge),
    dividendYield: rate(0, fromAge),
    dividendTax: rate(0, fromAge),
    capGainTax: rate(0, fromAge),
    fee: rate(0, fromAge),
    volatility: rate(kind === 'invest' ? 0.17 : 0, fromAge),
    marketCorr: kind === 'invest' ? 1 : 0,
    lockedUntilAge: null,
  };
}

export function defaultScenario(now = new Date()): Scenario {
  const startYear = now.getFullYear();
  const startMonth = now.getMonth() + 1;
  const start = 30;

  const cash: Account = { ...newAccount('cash', '現金', start), initial: 100, initialBasis: 100 };
  const tw: Account = {
    ...newAccount('invest', '台股 ETF', start),
    initial: 200,
    initialBasis: 180,
    annualReturn: rate(0.07, start),
    dividendYield: rate(0.035, start),
    dividendTax: rate(0.1, start),
    fee: rate(0.002, start),
    volatility: rate(0.18, start),
    marketCorr: 0.8,
  };
  const us: Account = {
    ...newAccount('invest', '美股 ETF', start),
    initial: 300,
    initialBasis: 260,
    annualReturn: rate(0.075, start),
    dividendYield: rate(0.013, start),
    dividendTax: rate(0.3, start),
    fee: rate(0.001, start),
    volatility: rate(0.17, start),
    marketCorr: 1,
  };
  const bond: Account = {
    ...newAccount('invest', '債券 ETF', start),
    annualReturn: rate(0.035, start),
    dividendYield: rate(0.035, start),
    fee: rate(0.001, start),
    volatility: rate(0.06, start),
    marketCorr: 0.1,
  };
  const pension: Account = {
    ...newAccount('pension', '勞退專戶', start),
    initial: 30,
    initialBasis: 30,
    annualReturn: rate(0.035, start),
    volatility: rate(0.05, start),
    marketCorr: 0.3,
    lockedUntilAge: 60,
  };
  const order = [cash.id, bond.id, tw.id, us.id, pension.id];
  const allocation = (twWeight: number, usWeight: number, bondWeight: number): Allocation => ({
    emergencyMonths: 6,
    prepayShare: 0,
    weights: { [tw.id]: twWeight, [us.id]: usWeight, [bond.id]: bondWeight },
    withdrawalOrder: [...order],
    rebalance: true,
  });

  return {
    version: 3,
    id: newId(),
    name: '範例情境',
    basics: {
      birthYear: startYear - start,
      birthMonth: startMonth,
      startYear,
      startMonth,
      endAge: 95,
      inflation: rate(0.02, start),
      retireMode: 'cashflow',
      retireAge: 55,
      payoffLoan: true,
    },
    incomes: [
      {
        id: newId(),
        name: '薪資',
        enabled: true,
        amount: [amount(200, start, 0.03), amount(300, 45, 0.01)],
        taxable: true,
        insured: true,
        stopsAtRetirement: true,
      },
      {
        id: newId(),
        name: '勞保年金',
        enabled: true,
        amount: [amount(0, start), amount(30, 65)],
        taxable: false,
        insured: false,
        stopsAtRetirement: false,
      },
    ],
    expenses: [
      { id: newId(), name: '生活', enabled: true, amount: [amount(70, start)] },
      { id: newId(), name: '房租', enabled: true, amount: [amount(30, start), amount(0, 38)] },
      { id: newId(), name: '保險與健保', enabled: true, amount: [amount(6, start)] },
    ],
    tax: {
      mode: 'detailed',
      simpleRate: rate(0.15, start),
      tables: [{ fromAge: start, value: taxTable115() }],
    },
    accounts: [cash, tw, us, bond, pension],
    allocation: [
      { fromAge: start, value: allocation(30, 60, 10) },
      { fromAge: 55, value: allocation(35, 40, 25) },
    ],
    properties: [
      {
        id: newId(),
        name: '自住房',
        enabled: true,
        buyAge: 38,
        price: 2000,
        downPayment: 500,
        inflatePrice: true,
        closingCostRate: 0.03,
        appreciation: rate(0.025, start),
        holdingCost: [amount(8, start)],
        sellAge: null,
        sellCostRate: 0.04,
        sellTaxRate: 0.1,
        loan: { rate: rate(0.023, start), years: 30, graceYears: 0, method: 'annuity', prepayments: [] },
      },
    ],
    pension: {
      employerRate: rate(0.06, start),
      selfRate: rate(0, start),
      wageCap: [amount(15, start)],
    },
    events: [{ id: newId(), name: '買車', enabled: true, age: 35, amount: -100, inflate: true }],
    stress: [
      { id: newId(), name: '退休第一年大跌', enabled: false, anchor: 'retire', age: 0, shock: -0.3 },
      { id: newId(), name: '第二年再跌', enabled: false, anchor: 'retire', age: 1, shock: -0.1 },
    ],
    random: { enabled: false, paths: 2000, seed: 1, targetSuccess: 0.9, bandLow: 0.1, bandHigh: 0.9 },
  };
}
