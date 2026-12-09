import type { Account, Allocation, Scenario, TaxTable } from '../model/types';
import { activeScenario } from './active';
import { annualIncomeTax, annualInsurance } from './tax';
import { amountAt, rateAt, setAt, sortByAge } from './timeline';

export interface CompiledAccount {
  id: string;
  name: string;
  kind: Account['kind'];
  initial: number;
  initialBasis: number;
  corr: number;
  unlockMonth: number;
  gross: Float64Array;
  drift: Float64Array;
  sd: Float64Array;
  dividend: Float64Array;
  dividendTax: Float64Array;
  capGainTax: Float64Array;
  fee: Float64Array;
}

export interface CompiledAllocation {
  emergencyMonths: number;
  prepayShare: number;
  rebalance: boolean;
  investIdx: number[];
  weights: number[];
  order: number[];
}

export interface CompiledProperty {
  id: string;
  name: string;
  buyMonth: number; // <= 0 表示模擬開始時已持有
  sellMonth: number; // -1 表示不賣
  price: number;
  loanAmount: number;
  upfront: number;
  appreciation: Float64Array;
  loanRate: Float64Array;
  loanMonths: number;
  graceMonths: number;
  principalMethod: boolean;
  prepay: Float64Array;
  sellCostRate: number;
  sellTaxRate: number;
}

export interface SeriesDef {
  id: string;
  name: string;
  kind: 'account' | 'property' | 'loan' | 'netWorth' | 'liquid';
}

export interface Compiled {
  months: number;
  startAge: number;
  endAge: number;
  ages: Float64Array;
  index: Float64Array;
  gross: [Float64Array, Float64Array]; // [工作中, 已退休]，以下同
  tax: [Float64Array, Float64Array];
  insurance: [Float64Array, Float64Array];
  selfPension: [Float64Array, Float64Array];
  employerPension: [Float64Array, Float64Array];
  expenses: Float64Array;
  holding: Float64Array;
  events: Float64Array;
  accounts: CompiledAccount[];
  cashIdx: number;
  pensionIdx: number;
  allocation: CompiledAllocation[];
  allocationAt: Uint16Array;
  properties: CompiledProperty[];
  ageShocks: Float64Array; // 0 表示無衝擊
  retireShocks: { offset: number; shock: number }[];
  payoffLoan: boolean;
  snapMonths: number[];
  series: SeriesDef[];
  seriesIdx: { account: number; property: number; loan: number; netWorth: number; liquid: number };
}

export function startAgeOf(s: Scenario): number {
  const { birthYear, birthMonth, startYear, startMonth } = s.basics;
  return startYear - birthYear + (startMonth - birthMonth) / 12;
}

function compileAllocation(allocation: Allocation, accounts: Account[]): CompiledAllocation {
  const investIdx: number[] = [];
  const raw: number[] = [];
  accounts.forEach((account, i) => {
    const weight = allocation.weights[account.id] ?? 0;
    if (account.kind === 'invest' && weight > 0) {
      investIdx.push(i);
      raw.push(weight);
    }
  });
  const total = raw.reduce((sum, w) => sum + w, 0);
  const listed = allocation.withdrawalOrder
    .map((id) => accounts.findIndex((a) => a.id === id))
    .filter((i) => i >= 0);
  const rest = accounts.map((_, i) => i).filter((i) => !listed.includes(i));
  return {
    emergencyMonths: allocation.emergencyMonths,
    prepayShare: allocation.prepayShare,
    rebalance: allocation.rebalance,
    investIdx,
    weights: raw.map((w) => w / total),
    order: [...listed, ...rest],
  };
}

export function compile(scenario: Scenario): Compiled {
  const s = activeScenario(scenario);
  const startAge = startAgeOf(s);
  const months = Math.max(1, Math.round((s.basics.endAge - startAge) * 12));
  const monthOf = (age: number) => Math.round((age - startAge) * 12);
  const ages = Float64Array.from({ length: months + 1 }, (_, m) => startAge + m / 12);
  const series = (fn: (m: number) => number) => Float64Array.from({ length: months }, (_, m) => fn(m));

  const inflation = sortByAge(s.basics.inflation);
  const index = new Float64Array(months + 1);
  index[0] = 1;
  for (let m = 0; m < months; m++) index[m + 1] = index[m] * (1 + rateAt(inflation, ages[m])) ** (1 / 12);

  const hasPension = s.accounts.some((account) => account.kind === 'pension');
  const wageCap = sortByAge(s.pension.wageCap);
  const employerRate = sortByAge(s.pension.employerRate);
  const selfRate = sortByAge(s.pension.selfRate);
  const simpleRate = sortByAge(s.tax.simpleRate);
  const tables = sortByAge(s.tax.tables);
  const incomes = s.incomes.map((income) => ({ income, amount: sortByAge(income.amount) }));

  const statePay = (m: number, retired: boolean) => {
    const age = ages[m];
    let gross = 0;
    let taxable = 0;
    let salary = 0;
    for (const { income, amount } of incomes) {
      if (retired && income.stopsAtRetirement) continue;
      const annual = amountAt(amount, age, index[m]);
      gross += annual;
      if (income.taxable) taxable += annual;
      if (income.insured) salary += annual;
    }
    const wage = hasPension ? Math.min(salary / 12, amountAt(wageCap, age, index[m])) : 0;
    const self = wage * rateAt(selfRate, age) * 12;
    const employer = wage * rateAt(employerRate, age) * 12;
    let tax: number;
    let insurance = 0;
    const net = Math.max(0, taxable - self);
    if (s.tax.mode === 'simple') {
      tax = net * rateAt(simpleRate, age);
    } else {
      const table: TaxTable = setAt(tables, age);
      const scale = table.indexed ? index[m] : 1;
      tax = annualIncomeTax(table, scale, net, Math.max(0, salary - self));
      insurance = annualInsurance(table, scale, salary);
    }
    return { gross, tax, insurance, self, employer };
  };

  const pay = (retired: boolean) => {
    const rows = Array.from({ length: months }, (_, m) => statePay(m, retired));
    const pick = (key: keyof (typeof rows)[number]) => Float64Array.from(rows, (r) => r[key] / 12);
    return {
      gross: pick('gross'),
      tax: pick('tax'),
      insurance: pick('insurance'),
      self: pick('self'),
      employer: pick('employer'),
    };
  };
  const working = pay(false);
  const retired = pay(true);

  const expenseLines = s.expenses.map((e) => sortByAge(e.amount));
  const expenses = series((m) => expenseLines.reduce((sum, line) => sum + amountAt(line, ages[m], index[m]), 0) / 12);

  const accounts: CompiledAccount[] = s.accounts.map((account) => {
    const annualReturn = sortByAge(account.annualReturn);
    const volatility = sortByAge(account.volatility);
    const dividend = sortByAge(account.dividendYield);
    const dividendTax = sortByAge(account.dividendTax);
    const capGainTax = sortByAge(account.capGainTax);
    const fee = sortByAge(account.fee);
    return {
      id: account.id,
      name: account.name,
      kind: account.kind,
      initial: account.initial,
      initialBasis: account.initialBasis,
      corr: Math.max(-1, Math.min(1, account.marketCorr)),
      unlockMonth: account.lockedUntilAge === null ? 0 : monthOf(account.lockedUntilAge),
      gross: series((m) => (1 + rateAt(annualReturn, ages[m])) ** (1 / 12)),
      drift: series((m) => Math.log(1 + rateAt(annualReturn, ages[m])) / 12),
      sd: series((m) => rateAt(volatility, ages[m]) / Math.sqrt(12)),
      dividend: series((m) => rateAt(dividend, ages[m]) / 12),
      dividendTax: series((m) => rateAt(dividendTax, ages[m])),
      capGainTax: series((m) => rateAt(capGainTax, ages[m])),
      fee: series((m) => rateAt(fee, ages[m]) / 12),
    };
  });

  const allocationSets = sortByAge(s.allocation);
  const allocation = allocationSets.map((set) => compileAllocation(set.value, s.accounts));
  const allocationAt = new Uint16Array(months);
  for (let m = 0; m < months; m++) {
    let current = 0;
    allocationSets.forEach((set, i) => {
      if (set.fromAge <= ages[m] + 1e-9) current = i;
    });
    allocationAt[m] = current;
  }

  const holding = new Float64Array(months);
  const properties: CompiledProperty[] = s.properties.map((property) => {
    const buyMonth = monthOf(property.buyAge);
    const owned = buyMonth <= 0;
    const sellMonth = property.sellAge === null ? -1 : monthOf(property.sellAge);
    const scale = !owned && property.inflatePrice && buyMonth <= months ? index[buyMonth] : 1;
    const price = property.price * scale;
    const down = Math.min(property.downPayment * scale, price);
    const appreciation = sortByAge(property.appreciation);
    const rate = sortByAge(property.loan.rate);
    const holdingCost = sortByAge(property.holdingCost);
    for (let m = Math.max(0, buyMonth); m < months && (sellMonth < 0 || m < sellMonth); m++) {
      holding[m] += amountAt(holdingCost, ages[m], index[m]) / 12;
    }
    const prepay = new Float64Array(months);
    for (const item of property.loan.prepayments) {
      const m = monthOf(item.age);
      if (m >= 0 && m < months) prepay[m] += item.amount;
    }
    return {
      id: property.id,
      name: property.name,
      buyMonth,
      sellMonth,
      price,
      loanAmount: price - down,
      upfront: owned ? 0 : down + price * property.closingCostRate,
      appreciation: series((m) => (1 + rateAt(appreciation, ages[m])) ** (1 / 12)),
      loanRate: series((m) => rateAt(rate, ages[m]) / 12),
      loanMonths: Math.round(property.loan.years * 12),
      graceMonths: Math.round(property.loan.graceYears * 12),
      principalMethod: property.loan.method === 'principal',
      prepay,
      sellCostRate: property.sellCostRate,
      sellTaxRate: property.sellTaxRate,
    };
  });

  const events = new Float64Array(months);
  for (const event of s.events) {
    const m = monthOf(event.age);
    if (m >= 0 && m < months) events[m] += event.amount * (event.inflate ? index[m] : 1);
  }

  const ageShocks = new Float64Array(months);
  const retireShocks: { offset: number; shock: number }[] = [];
  for (const stress of s.stress) {
    if (!stress.enabled) continue;
    if (stress.anchor === 'retire') {
      retireShocks.push({ offset: Math.round(stress.age * 12), shock: stress.shock });
    } else {
      const m = monthOf(stress.age);
      if (m >= 0 && m < months) ageShocks[m] = stress.shock;
    }
  }

  const snapMonths: number[] = [];
  for (let m = 0; m < months; m += 12) snapMonths.push(m);
  snapMonths.push(months);

  const defs: SeriesDef[] = [
    ...accounts.map((a) => ({ id: a.id, name: a.name, kind: 'account' as const })),
    ...properties.map((p) => ({ id: p.id, name: p.name, kind: 'property' as const })),
    ...properties.map((p) => ({ id: `${p.id}:loan`, name: `${p.name} 房貸`, kind: 'loan' as const })),
    { id: 'netWorth', name: '淨資產', kind: 'netWorth' },
    { id: 'liquid', name: '可動用資產', kind: 'liquid' },
  ];
  const propertyStart = accounts.length;
  const loanStart = propertyStart + properties.length;
  const netWorth = loanStart + properties.length;

  return {
    months,
    startAge,
    endAge: s.basics.endAge,
    ages,
    index,
    gross: [working.gross, retired.gross],
    tax: [working.tax, retired.tax],
    insurance: [working.insurance, retired.insurance],
    selfPension: [working.self, retired.self],
    employerPension: [working.employer, retired.employer],
    expenses,
    holding,
    events,
    accounts,
    cashIdx: Math.max(0, s.accounts.findIndex((a) => a.kind === 'cash')),
    pensionIdx: s.accounts.findIndex((a) => a.kind === 'pension'),
    allocation,
    allocationAt,
    properties,
    ageShocks,
    retireShocks,
    payoffLoan: s.basics.payoffLoan,
    snapMonths,
    series: defs,
    seriesIdx: {
      account: 0,
      property: propertyStart,
      loan: loanStart,
      netWorth,
      liquid: netWorth + 1,
    },
  };
}
