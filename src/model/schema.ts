import { z } from 'zod';
import type { Scenario } from './types';

const num = z.number().finite();
const rateSegments = z.array(z.object({ fromAge: num, value: num })).min(1);
const amountSegments = z
  .array(z.object({ fromAge: num, value: num, growth: num, inflate: z.boolean() }))
  .min(1);
const sets = <T extends z.ZodType>(value: T) => z.array(z.object({ fromAge: num, value })).min(1);

const insurance = z.object({ cap: num, rate: num, employeeShare: num });
const taxTable = z.object({
  exemption: num,
  standardDeduction: num,
  salaryDeduction: num,
  brackets: z.array(z.object({ upTo: num.nullable(), rate: num })).min(1),
  labor: insurance,
  nhi: insurance,
  indexed: z.boolean(),
});

const account = z.object({
  id: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  kind: z.enum(['cash', 'invest', 'pension']),
  initial: num,
  initialBasis: num,
  annualReturn: rateSegments,
  dividendYield: rateSegments,
  dividendTax: rateSegments,
  capGainTax: rateSegments,
  fee: rateSegments,
  volatility: rateSegments,
  marketCorr: num,
  lockedUntilAge: num.nullable(),
});

const allocation = z.object({
  emergencyMonths: num,
  prepayShare: num,
  weights: z.record(z.string(), num),
  withdrawalOrder: z.array(z.string()),
  rebalance: z.boolean(),
});

const property = z.object({
  id: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  buyAge: num,
  price: num,
  downPayment: num,
  inflatePrice: z.boolean(),
  closingCostRate: num,
  appreciation: rateSegments,
  holdingCost: amountSegments,
  sellAge: num.nullable(),
  sellCostRate: num,
  sellTaxRate: num,
  loan: z.object({
    rate: rateSegments,
    years: num,
    graceYears: num,
    method: z.enum(['annuity', 'principal']),
    prepayments: z.array(z.object({ id: z.string(), enabled: z.boolean(), age: num, amount: num })),
  }),
});

export const scenarioSchema = z.object({
  version: z.literal(3),
  id: z.string(),
  name: z.string(),
  basics: z.object({
    birthYear: num,
    birthMonth: num,
    startYear: num,
    startMonth: num,
    endAge: num,
    inflation: rateSegments,
    retireMode: z.enum(['fixed', 'cashflow']),
    retireAge: num,
    payoffLoan: z.boolean(),
  }),
  incomes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      enabled: z.boolean(),
      amount: amountSegments,
      taxable: z.boolean(),
      insured: z.boolean(),
      stopsAtRetirement: z.boolean(),
    }),
  ),
  expenses: z.array(z.object({ id: z.string(), name: z.string(), enabled: z.boolean(), amount: amountSegments })),
  tax: z.object({
    mode: z.enum(['simple', 'detailed']),
    simpleRate: rateSegments,
    tables: sets(taxTable),
  }),
  accounts: z.array(account),
  allocation: sets(allocation),
  properties: z.array(property),
  pension: z.object({ employerRate: rateSegments, selfRate: rateSegments, wageCap: amountSegments }),
  events: z.array(z.object({ id: z.string(), name: z.string(), enabled: z.boolean(), age: num, amount: num, inflate: z.boolean() })),
  stress: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      enabled: z.boolean(),
      anchor: z.enum(['age', 'retire']),
      age: num,
      shock: num,
    }),
  ),
  random: z.object({
    enabled: z.boolean(),
    paths: num,
    seed: num,
    targetSuccess: num,
    bandLow: num,
    bandHigh: num,
  }),
}) satisfies z.ZodType<Scenario>;

export const exportSchema = z.array(scenarioSchema).min(1);
