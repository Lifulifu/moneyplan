import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultScenario, newId } from '../model/defaults';
import { migrateScenario } from '../model/migrate';
import type { Scenario } from '../model/types';

interface Store {
  scenarios: Scenario[];
  activeId: string;
  real: boolean; // 圖表與明細以今天幣值顯示
  stacked: boolean;
  bandSeries: string;
  hidden: Record<string, boolean>;
  update: (recipe: (draft: Scenario) => void) => void;
  select: (id: string) => void;
  duplicate: () => void;
  remove: () => void;
  importAll: (list: Scenario[]) => void;
  setView: (patch: Partial<Pick<Store, 'real' | 'stacked' | 'bandSeries' | 'hidden'>>) => void;
}

const first = defaultScenario();

export const useStore = create<Store>()(
  persist(
    (set) => ({
      scenarios: [first],
      activeId: first.id,
      real: true,
      stacked: false,
      bandSeries: 'netWorth',
      hidden: { liquid: true },
      update: (recipe) =>
        set((state) => ({
          scenarios: state.scenarios.map((s) => {
            if (s.id !== state.activeId) return s;
            const draft = structuredClone(s);
            recipe(draft);
            return draft;
          }),
        })),
      select: (id) => set({ activeId: id }),
      duplicate: () =>
        set((state) => {
          const source = state.scenarios.find((s) => s.id === state.activeId) ?? state.scenarios[0];
          const copy = { ...structuredClone(source), id: newId(), name: `${source.name} 副本` };
          return { scenarios: [...state.scenarios, copy], activeId: copy.id };
        }),
      remove: () =>
        set((state) => {
          if (state.scenarios.length <= 1) return state;
          const scenarios = state.scenarios.filter((s) => s.id !== state.activeId);
          return { scenarios, activeId: scenarios[0].id };
        }),
      importAll: (list) =>
        set((state) => {
          const taken = new Set(state.scenarios.map((s) => s.id));
          const added = list.map((s) => (taken.has(s.id) ? { ...s, id: newId() } : s));
          return { scenarios: [...state.scenarios, ...added], activeId: added[0].id };
        }),
      setView: (patch) => set(patch),
    }),
    {
      name: 'moneyplan.v1',
      version: 3,
      migrate: (state) => {
        const persisted = state as Store;
        return { ...persisted, scenarios: persisted.scenarios.map((s) => migrateScenario(s) as Scenario) };
      },
      partialize: ({ scenarios, activeId, real, stacked, bandSeries, hidden }) => ({
        scenarios,
        activeId,
        real,
        stacked,
        bandSeries,
        hidden,
      }),
    },
  ),
);

export function useActive(): Scenario {
  return useStore((state) => state.scenarios.find((s) => s.id === state.activeId) ?? state.scenarios[0]);
}
