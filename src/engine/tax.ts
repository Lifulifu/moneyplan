import type { InsuranceRule, TaxTable } from '../model/types';

// taxable 為全年應稅所得，salary 為其中的薪資所得；scale 為門檻的通膨倍數。
export function annualIncomeTax(table: TaxTable, scale: number, taxable: number, salary: number): number {
  const deductions =
    (table.exemption + table.standardDeduction) * scale + Math.min(salary, table.salaryDeduction * scale);
  const net = Math.max(0, taxable - deductions);
  let tax = 0;
  let lower = 0;
  for (const { upTo, rate } of table.brackets) {
    const upper = upTo === null ? Infinity : upTo * scale;
    tax += Math.max(0, Math.min(net, upper) - lower) * rate;
    lower = upper;
    if (net <= upper) break;
  }
  return tax;
}

function premium(rule: InsuranceRule, scale: number, monthlyWage: number): number {
  return Math.min(monthlyWage, rule.cap * scale) * rule.rate * rule.employeeShare;
}

export function annualInsurance(table: TaxTable, scale: number, salary: number): number {
  const monthly = salary / 12;
  return (premium(table.labor, scale, monthly) + premium(table.nhi, scale, monthly)) * 12;
}
