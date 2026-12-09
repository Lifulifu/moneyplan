// 所有金額單位為萬元，比率以小數表示（0.03 = 3%）。

export interface RateSegment {
  fromAge: number;
  value: number;
}

// 金額以今天幣值輸入；inflate 為 true 時再乘上累積通膨。
export interface AmountSegment extends RateSegment {
  growth: number;
  inflate: boolean;
}

// 一整組設定跟著時段切換，例如級距表、配置比例。
export interface SetSegment<T> {
  fromAge: number;
  value: T;
}

export type RetireMode = 'fixed' | 'cashflow';

export interface Basics {
  birthYear: number;
  birthMonth: number;
  startYear: number;
  startMonth: number;
  endAge: number;
  inflation: RateSegment[];
  retireMode: RetireMode;
  retireAge: number;
  payoffLoan: boolean; // 退休時還清房貸
}

export interface Income {
  id: string;
  name: string;
  enabled: boolean; // 關閉時保留資料但不計入計算，以下同
  amount: AmountSegment[];
  taxable: boolean;
  insured: boolean; // 薪資類：適用薪資扣除額，計入勞健保與勞退
  stopsAtRetirement: boolean;
}

export interface Expense {
  id: string;
  name: string;
  enabled: boolean;
  amount: AmountSegment[];
}

export interface Bracket {
  upTo: number | null;
  rate: number;
}

export interface InsuranceRule {
  cap: number; // 月投保上限
  rate: number;
  employeeShare: number;
}

export interface TaxTable {
  exemption: number;
  standardDeduction: number;
  salaryDeduction: number;
  brackets: Bracket[];
  labor: InsuranceRule;
  nhi: InsuranceRule;
  indexed: boolean; // 金額門檻隨通膨調整
}

export interface TaxConfig {
  mode: 'simple' | 'detailed';
  simpleRate: RateSegment[];
  tables: SetSegment<TaxTable>[];
}

export type AccountKind = 'cash' | 'invest' | 'pension';

export interface Account {
  id: string;
  name: string;
  enabled: boolean;
  kind: AccountKind;
  initial: number;
  initialBasis: number;
  annualReturn: RateSegment[]; // 含股利的複合年化總報酬
  dividendYield: RateSegment[];
  dividendTax: RateSegment[];
  capGainTax: RateSegment[];
  fee: RateSegment[];
  volatility: RateSegment[];
  marketCorr: number;
  lockedUntilAge: number | null;
}

export interface Allocation {
  emergencyMonths: number;
  prepayShare: number; // 結餘中用於提前還款的比例
  weights: Record<string, number>; // 投資帳戶的投入比例
  withdrawalOrder: string[];
  rebalance: boolean;
}

export interface Prepayment {
  id: string;
  enabled: boolean;
  age: number;
  amount: number;
}

export interface Loan {
  rate: RateSegment[];
  years: number;
  graceYears: number;
  method: 'annuity' | 'principal';
  prepayments: Prepayment[];
}

export interface Property {
  id: string;
  name: string;
  enabled: boolean;
  buyAge: number;
  price: number;
  downPayment: number;
  inflatePrice: boolean;
  closingCostRate: number;
  appreciation: RateSegment[];
  holdingCost: AmountSegment[];
  sellAge: number | null;
  sellCostRate: number;
  sellTaxRate: number;
  loan: Loan;
}

export interface Pension {
  employerRate: RateSegment[];
  selfRate: RateSegment[];
  wageCap: AmountSegment[]; // 月提繳工資上限
}

export interface CashEvent {
  id: string;
  name: string;
  enabled: boolean;
  age: number;
  amount: number; // 正為流入，負為流出
  inflate: boolean;
}

export interface StressEvent {
  id: string;
  name: string;
  enabled: boolean;
  anchor: 'age' | 'retire';
  age: number; // anchor 為 retire 時是退休後第幾年
  shock: number; // -0.3 = 大盤跌 30%，各帳戶依相關性承受
}

export interface RandomConfig {
  enabled: boolean;
  paths: number;
  seed: number;
  targetSuccess: number;
  bandLow: number;
  bandHigh: number;
}

export interface Scenario {
  version: 3;
  id: string;
  name: string;
  basics: Basics;
  incomes: Income[];
  expenses: Expense[];
  tax: TaxConfig;
  accounts: Account[];
  allocation: SetSegment<Allocation>[];
  properties: Property[];
  pension: Pension;
  events: CashEvent[];
  stress: StressEvent[];
  random: RandomConfig;
}
