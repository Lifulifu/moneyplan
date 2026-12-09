type Raw = Record<string, any>;

// v2 移除提領率：提領率達標就退休改為現金流法，還清房貸的設定移到基本資料。
function toV2(scenario: Raw): Raw {
  const { fi, ...rest } = scenario;
  const { retireMode } = scenario.basics;
  return {
    ...rest,
    version: 2,
    basics: {
      ...scenario.basics,
      retireMode: retireMode === 'withdrawal' ? 'cashflow' : retireMode,
      payoffLoan: fi?.payoffLoan ?? true,
    },
  };
}

// v3 讓每個項目可以暫時不計入計算，舊資料全部維持計入。
function toV3(scenario: Raw): Raw {
  const on = (items: Raw[]): Raw[] => items.map((item) => ({ ...item, enabled: true }));
  return {
    ...scenario,
    version: 3,
    incomes: on(scenario.incomes),
    expenses: on(scenario.expenses),
    accounts: on(scenario.accounts),
    events: on(scenario.events),
    properties: on(scenario.properties).map((property) => ({
      ...property,
      loan: { ...property.loan, prepayments: on(property.loan.prepayments) },
    })),
  };
}

// 舊版情境升級到目前格式；瀏覽器存檔與匯入的 JSON 都會經過這裡。
export function migrateScenario(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  let scenario = raw as Raw;
  if (scenario.version === 1) scenario = toV2(scenario);
  if (scenario.version === 2) scenario = toV3(scenario);
  return scenario;
}
