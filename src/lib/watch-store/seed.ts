/** 初回起動時のお試しデータ（設定画面から消せる） */
import { mockInstruments } from '../market-data/mock';
import { addDipLevel, addWatch, createList, emptyState, updateWatch, type WatchState } from './state';

const inst = (id: string) => mockInstruments.find((i) => i.id === id)!;

export function buildDemoState(): WatchState {
  let s: WatchState = emptyState;
  let jp: string;
  let us: string;
  [s, jp] = createList(s, '日本株・長期');
  [s, us] = createList(s, '米国テック');

  let w: string;
  [s, w] = addWatch(s, inst('JP:7203'), [jp]);
  [s] = addDipLevel(s, w, { kind: 'price', value: 2700, shares: 100 });
  [s] = addDipLevel(s, w, { kind: 'price', value: 2500, shares: 100 });
  [s] = addDipLevel(s, w, { kind: 'price', value: 2300, shares: 200 });
  s = updateWatch(s, w, { note: '配当利回り 3% を超えたら買い増し', priority: 'high' });

  [s, w] = addWatch(s, inst('JP:6758'), [jp]);
  [s] = addDipLevel(s, w, { kind: 'drawdown_pct', value: 10, shares: 100 });
  [s] = addDipLevel(s, w, { kind: 'drawdown_pct', value: 20, shares: 100 });

  [s, w] = addWatch(s, inst('JP:8306'), [jp]);
  [s] = addDipLevel(s, w, { kind: 'price', value: 1950, shares: 100 });
  [s] = addDipLevel(s, w, { kind: 'price', value: 1800, shares: 200 });

  [s, w] = addWatch(s, inst('US:AAPL'), [us]);
  [s] = addDipLevel(s, w, { kind: 'price', value: 236, shares: 10 });
  [s] = addDipLevel(s, w, { kind: 'price', value: 215, shares: 10 });

  // 自動の3段（52週高値から −10% / −20% / −30%）
  [s, w] = addWatch(s, inst('US:NVDA'), [us], { defaultDips: true });
  [s] = addWatch(s, inst('US:MSFT'), [us], { defaultDips: true });
  return { ...s, origin: 'demo' };
}
