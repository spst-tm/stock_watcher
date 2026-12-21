import { describe, expect, it } from 'vitest';

import { filterByDepth, sortWatches, type SortableWatch } from './sort';

type W = SortableWatch & { id: string };
const w = (id: string, price: number | null, nextTarget: number | null, changeRate: number | null): W => ({ id, price, nextTarget, changeRate });

const items: W[] = [
  w('far', 120, 100, 0.01),
  w('none', 100, null, -0.05),
  w('reached', 95, 100, -0.02),
  w('near', 102, 100, 0.0),
  w('noquote', null, 100, null),
];

describe('sortWatches', () => {
  it('リストの順はそのまま', () => {
    expect(sortWatches(items, 'default', (x) => x).map((x) => x.id)).toEqual(['far', 'none', 'reached', 'near', 'noquote']);
  });

  it('押し目が近い順: 到達 → 近い → 遠い → 押し目なし', () => {
    expect(sortWatches(items, 'dip', (x) => x).map((x) => x.id)).toEqual(['reached', 'near', 'far', 'none', 'noquote']);
  });

  it('下落が大きい順: 前日比の小さい順、株価なしは最後', () => {
    expect(sortWatches(items, 'drop', (x) => x).map((x) => x.id)).toEqual(['none', 'reached', 'near', 'far', 'noquote']);
  });
});

describe('Depth Level', () => {
  const items = [
    { id: 'a', depth: null },
    { id: 'b', depth: 2 },
    { id: 'c', depth: 1 },
    { id: 'd', depth: 2 },
  ];
  const get = (x: { depth: number | null }): SortableWatch => ({ price: 1, nextTarget: null, changeRate: null, depth: x.depth });

  it('深い順に並べ、届いていない銘柄は最後', () => {
    expect(sortWatches(items, 'depth', get).map((x) => x.id)).toEqual(['b', 'd', 'c', 'a']);
  });

  it('到達だけ・特定の段だけに絞り込める', () => {
    expect(filterByDepth(items, 'all', (x) => x.depth)).toHaveLength(4);
    expect(filterByDepth(items, 'reached', (x) => x.depth).map((x) => x.id)).toEqual(['b', 'c', 'd']);
    expect(filterByDepth(items, 2, (x) => x.depth).map((x) => x.id)).toEqual(['b', 'd']);
  });
});
