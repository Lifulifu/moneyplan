import type { Scenario } from '../model/types';

const on = <T extends { enabled: boolean }>(items: T[]) => items.filter((item) => item.enabled);

// 計算前先移除關閉的項目，結果才會和真的刪掉完全相同。
// 現金帳戶是資金流動的必要帳戶，關閉時只把起始餘額歸零。
export function activeScenario(s: Scenario): Scenario {
  return {
    ...s,
    incomes: on(s.incomes),
    expenses: on(s.expenses),
    accounts: s.accounts.flatMap((account) => {
      if (account.enabled) return [account];
      return account.kind === 'cash' ? [{ ...account, initial: 0, initialBasis: 0 }] : [];
    }),
    properties: on(s.properties).map((property) => ({
      ...property,
      loan: { ...property.loan, prepayments: on(property.loan.prepayments) },
    })),
    events: on(s.events),
    stress: on(s.stress),
  };
}

// 比較基準：所有項目都計入，壓力測試全部關閉。
export function baselineScenario(s: Scenario): Scenario {
  const all = <T extends { enabled: boolean }>(items: T[]) => items.map((item) => ({ ...item, enabled: true }));
  return {
    ...s,
    incomes: all(s.incomes),
    expenses: all(s.expenses),
    accounts: all(s.accounts),
    properties: all(s.properties).map((property) => ({
      ...property,
      loan: { ...property.loan, prepayments: all(property.loan.prepayments) },
    })),
    events: all(s.events),
    stress: s.stress.map((item) => ({ ...item, enabled: false })),
  };
}

// 目前和基準不同的項目名稱。
export function changedItems(s: Scenario): string[] {
  const off = <T extends { enabled: boolean; name: string }>(items: T[]) =>
    items.filter((item) => !item.enabled).map((item) => item.name);
  return [
    ...off(s.incomes),
    ...off(s.expenses),
    ...off(s.accounts),
    ...off(s.properties),
    ...s.properties.flatMap((property) =>
      property.loan.prepayments.filter((item) => !item.enabled).map(() => `${property.name} 提前還款`),
    ),
    ...off(s.events),
    ...s.stress.filter((item) => item.enabled).map((item) => `壓力測試：${item.name}`),
  ];
}
