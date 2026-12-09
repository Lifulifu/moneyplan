import type { Compiled, CompiledAllocation, CompiledProperty } from './compile';

export interface YearRow {
  age: number;
  grossIncome: number;
  tax: number;
  insurance: number;
  selfPension: number;
  employerPension: number;
  expenses: number;
  holding: number;
  interest: number;
  principal: number;
  upfront: number;
  events: number;
  saleNet: number;
  investGain: number;
  dividendTax: number;
  fees: number;
  capGainTax: number;
  shortfall: number;
}

export interface PathOptions {
  retireMonth: number | null;
  factors?: Float64Array; // 隨機報酬表，[月][帳戶] 的總報酬倍數
  factorOffset?: number;
  rows?: YearRow[];
  snapshots?: Float64Array;
  snapshotOffset?: number;
  stopOnShortfall?: boolean;
}

export interface PathOutcome {
  retireMonth: number | null;
  depletedMonth: number | null;
  shortfall: number;
}

const emptyRow = (age: number): YearRow => ({
  age,
  grossIncome: 0,
  tax: 0,
  insurance: 0,
  selfPension: 0,
  employerPension: 0,
  expenses: 0,
  holding: 0,
  interest: 0,
  principal: 0,
  upfront: 0,
  events: 0,
  saleNet: 0,
  investGain: 0,
  dividendTax: 0,
  fees: 0,
  capGainTax: 0,
  shortfall: 0,
});

function loanPayment(p: CompiledProperty, balance: number, m: number): number {
  if (balance <= 0) return 0;
  const paid = m - Math.max(p.buyMonth, 0);
  const left = p.loanMonths - paid;
  const r = p.loanRate[m];
  if (paid < p.graceMonths) return balance * r;
  if (left <= 1) return balance * (1 + r);
  if (p.principalMethod) return balance / left + balance * r;
  return r > 0 ? (balance * r) / (1 - (1 + r) ** -left) : balance / left;
}

export function runPath(c: Compiled, options: PathOptions): PathOutcome {
  const { retireMonth, factors, rows, snapshots, stopOnShortfall } = options;
  const snapshotOffset = options.snapshotOffset ?? 0;
  const factorOffset = options.factorOffset ?? 0;
  const seriesCount = c.series.length;
  const accounts = c.accounts;
  const properties = c.properties;
  const A = accounts.length;
  const P = properties.length;

  const balance = new Float64Array(A);
  const basis = new Float64Array(A);
  for (let i = 0; i < A; i++) {
    balance[i] = accounts[i].initial;
    basis[i] = accounts[i].initialBasis;
  }
  const value = new Float64Array(P);
  const debt = new Float64Array(P);
  for (let i = 0; i < P; i++) {
    if (properties[i].buyMonth <= 0) {
      value[i] = properties[i].price;
      debt[i] = properties[i].loanAmount;
    }
  }

  let year = rows ? emptyRow(c.startAge) : null;
  let capGainTax = 0;
  let retiredAt: number | null = null;
  let depletedMonth: number | null = null;
  let totalShortfall = 0;
  let snapIndex = 0;

  const liquidAt = (m: number) => {
    let sum = 0;
    for (let i = 0; i < A; i++) if (accounts[i].unlockMonth <= m) sum += balance[i];
    return sum;
  };

  const snapshot = (m: number) => {
    if (!snapshots) return;
    const at = snapshotOffset + snapIndex * seriesCount;
    let net = 0;
    for (let i = 0; i < A; i++) {
      snapshots[at + c.seriesIdx.account + i] = balance[i];
      net += balance[i];
    }
    for (let i = 0; i < P; i++) {
      snapshots[at + c.seriesIdx.property + i] = value[i];
      snapshots[at + c.seriesIdx.loan + i] = -debt[i];
      net += value[i] - debt[i];
    }
    snapshots[at + c.seriesIdx.netWorth] = net;
    snapshots[at + c.seriesIdx.liquid] = liquidAt(m);
    snapIndex++;
  };

  // 依提領順序賣出，回傳實際拿到的稅後金額。
  const withdraw = (need: number, m: number, set: CompiledAllocation) => {
    let remain = need;
    for (const i of set.order) {
      if (remain <= 1e-9) break;
      const account = accounts[i];
      if (account.unlockMonth > m || balance[i] <= 0) continue;
      const held = balance[i];
      const gain = held > basis[i] ? 1 - basis[i] / held : 0;
      const taxRate = account.kind === 'cash' ? 0 : gain * account.capGainTax[m];
      const sold = Math.min(held, remain / (1 - taxRate));
      const tax = sold * taxRate;
      basis[i] -= (sold / held) * basis[i];
      balance[i] = held - sold;
      capGainTax += tax;
      remain -= sold - tax;
    }
    return need - Math.max(remain, 0);
  };

  const targets = new Float64Array(A);
  const rebalance = (set: CompiledAllocation, m: number) => {
    let total = 0;
    let weightSum = 0;
    for (let k = 0; k < set.investIdx.length; k++) {
      const i = set.investIdx[k];
      if (accounts[i].unlockMonth > m) continue;
      total += balance[i];
      weightSum += set.weights[k];
    }
    if (total <= 0 || weightSum <= 0) return;
    let proceeds = 0;
    let shortage = 0;
    for (let k = 0; k < set.investIdx.length; k++) {
      const i = set.investIdx[k];
      if (accounts[i].unlockMonth > m) continue;
      targets[i] = (total * set.weights[k]) / weightSum;
      const excess = balance[i] - targets[i];
      if (excess > 0) {
        const gain = balance[i] > basis[i] ? 1 - basis[i] / balance[i] : 0;
        const tax = excess * gain * accounts[i].capGainTax[m];
        basis[i] -= (excess / balance[i]) * basis[i];
        balance[i] -= excess;
        proceeds += excess - tax;
        capGainTax += tax;
      } else {
        shortage -= excess;
      }
    }
    if (shortage <= 0) return;
    for (const i of set.investIdx) {
      if (accounts[i].unlockMonth > m) continue;
      const missing = targets[i] - balance[i];
      if (missing > 0) {
        const add = (proceeds * missing) / shortage;
        balance[i] += add;
        basis[i] += add;
      }
    }
  };

  let m = 0;
  for (; m < c.months; m++) {
    const set = c.allocation[c.allocationAt[m]];
    if (m === c.snapMonths[snapIndex]) snapshot(m);

    let principalPaid = 0;
    let interestPaid = 0;
    if (retiredAt === null && retireMonth !== null && m >= retireMonth) {
      retiredAt = m;
      if (c.payoffLoan) {
        for (let i = 0; i < P; i++) {
          if (debt[i] <= 0) continue;
          const got = withdraw(debt[i], m, set);
          debt[i] -= got;
          principalPaid += got;
        }
      }
    }

    const state = retiredAt === null ? 0 : 1;
    const gross = c.gross[state][m];
    const tax = c.tax[state][m];
    const insurance = c.insurance[state][m];
    const self = c.selfPension[state][m];
    const employer = c.employerPension[state][m];
    const spending = c.expenses[m] + c.holding[m];

    let upfront = 0;
    let saleNet = 0;
    let prepaid = 0;
    let payments = 0;
    for (let i = 0; i < P; i++) {
      const p = properties[i];
      if (m === p.buyMonth) {
        value[i] = p.price;
        debt[i] = p.loanAmount;
        upfront += p.upfront;
        // 退休後才買的房子同樣適用「退休時還清」，否則晚買反而占便宜。
        if (retiredAt !== null && c.payoffLoan) {
          const got = withdraw(debt[i], m, set);
          debt[i] -= got;
          principalPaid += got;
        }
      }
      if (m === p.sellMonth && value[i] > 0) {
        const gain = Math.max(0, value[i] - p.price);
        saleNet += value[i] * (1 - p.sellCostRate) - debt[i] - gain * p.sellTaxRate;
        value[i] = 0;
        debt[i] = 0;
        continue;
      }
      if (debt[i] > 0) {
        const payment = loanPayment(p, debt[i], m);
        const interest = debt[i] * p.loanRate[m];
        const principal = Math.min(debt[i], payment - interest);
        debt[i] -= principal;
        interestPaid += interest;
        principalPaid += principal;
        payments += interest + principal;
        const extra = Math.min(p.prepay[m], debt[i]);
        debt[i] -= extra;
        prepaid += extra;
      }
    }

    if (c.pensionIdx >= 0) {
      balance[c.pensionIdx] += self + employer;
      basis[c.pensionIdx] += self + employer;
    }

    const flow = gross - tax - insurance - self - spending - payments - upfront - prepaid + c.events[m] + saleNet;
    let shortfall = 0;
    if (flow >= 0) {
      const cash = c.cashIdx;
      const buffer = Math.max(0, set.emergencyMonths * spending - balance[cash]);
      const toCash = Math.min(flow, buffer);
      balance[cash] += toCash;
      basis[cash] += toCash;
      let rest = flow - toCash;
      if (set.prepayShare > 0) {
        let budget = rest * set.prepayShare;
        for (let i = 0; i < P && budget > 0; i++) {
          const used = Math.min(budget, debt[i]);
          debt[i] -= used;
          budget -= used;
          rest -= used;
          prepaid += used;
        }
      }
      if (set.investIdx.length === 0) {
        balance[cash] += rest;
        basis[cash] += rest;
      } else {
        for (let k = 0; k < set.investIdx.length; k++) {
          const i = set.investIdx[k];
          const add = rest * set.weights[k];
          balance[i] += add;
          basis[i] += add;
        }
      }
    } else {
      const need = -flow;
      const got = withdraw(need, m, set);
      shortfall = need - got;
      if (shortfall > 1e-6) {
        totalShortfall += shortfall;
        if (depletedMonth === null) {
          depletedMonth = m;
          if (stopOnShortfall) break;
        }
      } else {
        shortfall = 0;
      }
    }

    let shock = c.ageShocks[m];
    if (retiredAt !== null) {
      for (const item of c.retireShocks) if (m === retiredAt + item.offset) shock = item.shock;
    }
    const factorRow = factorOffset + m * A;
    let investGain = 0;
    let dividendTax = 0;
    let fees = 0;
    for (let i = 0; i < A; i++) {
      const account = accounts[i];
      let factor = factors ? factors[factorRow + i] : account.gross[m];
      if (shock !== 0 && account.kind !== 'cash') factor *= 1 + shock * account.corr;
      const held = balance[i];
      const dividend = held * account.dividend[m];
      const withheld = dividend * account.dividendTax[m];
      const fee = held * account.fee[m];
      balance[i] = held * factor - withheld - fee;
      basis[i] += dividend - withheld;
      investGain += held * (factor - 1);
      dividendTax += withheld;
      fees += fee;
    }

    for (let i = 0; i < P; i++) value[i] *= properties[i].appreciation[m];
    if (set.rebalance && (m + 1) % 12 === 0) rebalance(set, m);

    if (year) {
      year.grossIncome += gross;
      year.tax += tax;
      year.insurance += insurance;
      year.selfPension += self;
      year.employerPension += employer;
      year.expenses += c.expenses[m];
      year.holding += c.holding[m];
      year.interest += interestPaid;
      year.principal += principalPaid + prepaid;
      year.upfront += upfront;
      year.events += c.events[m];
      year.saleNet += saleNet;
      year.investGain += investGain;
      year.dividendTax += dividendTax;
      year.fees += fees;
      year.capGainTax += capGainTax;
      year.shortfall += shortfall;
      if ((m + 1) % 12 === 0 || m + 1 === c.months) {
        rows!.push(year);
        year = emptyRow(c.ages[m + 1]);
      }
    }
    capGainTax = 0;
  }

  if (m === c.months) snapshot(m);
  return { retireMonth: retiredAt, depletedMonth, shortfall: totalShortfall };
}
