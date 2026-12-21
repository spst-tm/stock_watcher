import { describe, expect, it } from 'vitest';

import { currentDepth, dipTargetPrice, findOrderIssues, nextDip, recentHigh, referencePrice, resolveDips, simpleMovingAverage, summarizePlan } from './dips';
import type { DailyBar } from './market-data/types';
import type { DipLevel } from './types';

const level = (over: Partial<DipLevel>): DipLevel => ({
  id: `d${over.step ?? 1}`,
  watchId: 'w',
  step: 1,
  kind: 'price',
  value: 100,
  shares: 100,
  status: 'pending',
  boughtPrice: null,
  reachedAt: null,
  ...over,
});

const bar = (date: string, close: number, high = close): DailyBar => ({ date, open: close, high, low: close, close, volume: 1 });

describe('dipTargetPrice', () => {
  it('価格指定はそのまま', () => {
    expect(dipTargetPrice({ kind: 'price', value: 2700 }, { basePrice: null })).toBe(2700);
  });
  it('下落率は基準価格から計算する', () => {
    expect(dipTargetPrice({ kind: 'drawdown_pct', value: 10 }, { basePrice: 3000 })).toBeCloseTo(2700);
  });
  it('基準価格がなければ決まらない', () => {
    expect(dipTargetPrice({ kind: 'drawdown_pct', value: 10 }, { basePrice: null })).toBeNull();
  });
  it('移動平均は日足から計算する', () => {
    const bars = [bar('2026-01-01', 10), bar('2026-01-02', 20), bar('2026-01-05', 30)];
    expect(dipTargetPrice({ kind: 'moving_average', value: 2 }, { basePrice: null, bars })).toBe(25);
    expect(simpleMovingAverage(bars, 5)).toBeNull();
  });
});

describe('recentHigh', () => {
  it('高値の最大を返す（高値がなければ終値）', () => {
    expect(recentHigh([bar('a', 10, 12), { ...bar('b', 15), high: null }, bar('c', 11)])).toBe(15);
    expect(recentHigh([])).toBeNull();
  });
});

describe('resolveDips', () => {
  const levels = [level({ step: 2, value: 90 }), level({ step: 1, value: 100 })];

  it('段の順に並べ、距離を付ける', () => {
    const r = resolveDips(levels, { basePrice: null }, 105);
    expect(r.map((d) => d.step)).toEqual([1, 2]);
    expect(r[0].distance).toBeCloseTo(0.05);
    expect(r[0].displayStatus).toBe('pending');
  });

  it('現在値が押し目以下なら到達', () => {
    const r = resolveDips(levels, { basePrice: null }, 95);
    expect(r.map((d) => d.displayStatus)).toEqual(['reached', 'pending']);
    expect(nextDip(r)?.step).toBe(1);
  });

  it('到達の記録があれば、値が戻っても到達のまま', () => {
    const r = resolveDips([level({ reachedAt: '2026-12-01T00:00:00Z' })], { basePrice: null }, 120);
    expect(r[0].displayStatus).toBe('reached');
  });

  it('次の押し目は購入済み・スキップを飛ばす', () => {
    const r = resolveDips(
      [level({ step: 1, status: 'bought' }), level({ step: 2, value: 90, status: 'skipped' }), level({ step: 3, value: 80 })],
      { basePrice: null },
      85,
    );
    expect(nextDip(r)?.step).toBe(3);
  });

  it('全段が終わっていれば次はない', () => {
    expect(nextDip(resolveDips([level({ status: 'bought' })], { basePrice: null }, 100))).toBeNull();
  });
});

describe('summarizePlan', () => {
  it('スキップを除いて予算と平均取得単価を出す。購入済みは実際の単価を使う', () => {
    const r = resolveDips(
      [
        level({ step: 1, value: 100, shares: 100, status: 'bought', boughtPrice: 98 }),
        level({ step: 2, value: 90, shares: 100 }),
        level({ step: 3, value: 80, shares: 200, status: 'skipped' }),
      ],
      { basePrice: null },
      95,
    );
    const s = summarizePlan(r);
    expect(s.totalShares).toBe(200);
    expect(s.totalCost).toBe(9800 + 9000);
    expect(s.averagePrice).toBe(94);
    expect(s.boughtShares).toBe(100);
    expect(s.boughtAveragePrice).toBe(98);
    expect(s.incomplete).toBe(false);
  });

  it('価格が決まらない段があれば不完全とする', () => {
    const s = summarizePlan(resolveDips([level({ kind: 'drawdown_pct', value: 10 })], { basePrice: null }, 100));
    expect(s.incomplete).toBe(true);
    expect(s.averagePrice).toBeNull();
  });
});

describe('findOrderIssues', () => {
  it('上の段より高い押し目を見つける', () => {
    const r = resolveDips([level({ step: 1, value: 100 }), level({ step: 2, value: 110 }), level({ step: 3, value: 90 })], { basePrice: null }, 120);
    expect(findOrderIssues(r)).toEqual([2]);
  });
});

describe('押し目の基準', () => {
  const series = (n: number, f: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => ({ date: `d${i}`, open: null, high: null, low: null, close: f(i), volume: null }));

  it('1年・半年・3年の高値は、それぞれの期間の最高値', () => {
    // 3年前に 300、1年より前（半年より前）に 200、直近は 100
    const bars = series(800, (i) => (i === 100 ? 300 : i === 600 ? 200 : 100));
    expect(referencePrice('high_3y', bars)).toBe(300);
    expect(referencePrice('high_1y', bars)).toBe(200);
    expect(referencePrice('high_6m', bars)).toBe(100);
  });

  it('200日移動平均は200本そろわなければ出さない', () => {
    expect(referencePrice('sma_200', series(199, () => 10))).toBeNull();
    expect(referencePrice('sma_200', series(250, (i) => (i < 50 ? 0 : 10)))).toBe(10);
  });
});

describe('currentDepth', () => {
  const ladder = (price: number | null, over: Partial<DipLevel>[] = []) =>
    currentDepth(
      resolveDips(
        [90, 80, 70, 50, 30].map((value, i) => level({ step: i + 1, value, ...over[i] })),
        { basePrice: null },
        price,
      ),
      price,
    );

  it('まだどの段にも届いていなければ、次は Lv.1', () => {
    const r = ladder(95);
    expect(r.current).toBeNull();
    expect(r.upcoming?.step).toBe(1);
  });

  it('いちばん深く届いた段がいまの Depth、その次が次の段', () => {
    const r = ladder(75);
    expect(r.current?.step).toBe(2);
    expect(r.upcoming?.step).toBe(3);
  });

  it('購入済みの段も深さに数える。スキップした段は次の段にしない', () => {
    const r = ladder(85, [{ status: 'bought' }, {}, { status: 'skipped' }]);
    expect(r.current?.step).toBe(1);
    expect(r.upcoming?.step).toBe(2);
    expect(ladder(75, [{}, {}, { status: 'skipped' }]).upcoming?.step).toBe(4);
  });

  it('最後の段まで届いたら次はない', () => {
    const r = ladder(20);
    expect(r.current?.step).toBe(5);
    expect(r.upcoming).toBeNull();
  });
});
