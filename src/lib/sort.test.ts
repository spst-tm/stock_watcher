import { describe, expect, it } from 'vitest';

import { groupByReachedDepth, sortWatches, type SortableWatch } from './sort';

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

describe('groupByReachedDepth', () => {
  it('いちばん深く到達した段ごとに、深い順にまとめる', () => {
    const items = [
      { id: 'a', reached: [1] },
      { id: 'b', reached: [] },
      { id: 'c', reached: [1, 2, 3] },
      { id: 'd', reached: [1] },
    ];
    const groups = groupByReachedDepth(items, (x) => x.reached);
    expect(groups.map((g) => [g.step, g.items.map((x) => x.id)])).toEqual([
      [3, ['c']],
      [1, ['a', 'd']],
    ]);
  });
});
