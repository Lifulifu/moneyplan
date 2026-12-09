import { startAgeOf } from '../../engine/compile';
import { useActive, useStore } from '../../state/store';

export function useEdit() {
  const s = useActive();
  const update = useStore((state) => state.update);
  return { s, update, startAge: startAgeOf(s), endAge: s.basics.endAge };
}
