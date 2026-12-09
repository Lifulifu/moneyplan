import type { Scenario } from '../model/types';
import { monteCarlo } from './montecarlo';

self.onmessage = (event: MessageEvent<Scenario>) => {
  const result = monteCarlo(event.data, (done) => self.postMessage({ type: 'progress', done }));
  self.postMessage({ type: 'done', result });
};
