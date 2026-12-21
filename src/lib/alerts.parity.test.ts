/**
 * 引け後の判定ジョブ（supabase/functions/_shared/alerts.ts）は、アプリの判定（alerts.ts / dips.ts）の写し。
 * 同じ入力で同じ結果になることを確かめ、片方だけ直したときに気づけるようにする。
 */
import { describe, expect, it } from 'vitest';

import * as server from '../../supabase/functions/_shared/alerts';
import { DefaultAlertRules, dedupeAlerts, evaluateWatchAlerts, type PastAlert } from './alerts';
import { BaseRefDays, BaseRefs, dipStepName, recentHigh, referencePrice, resolveDips } from './dips';
import type { DailyBar } from './market-data/types';
import type { DipLevel } from './types';

const closes = [120, 118, 125, 130, 128, 122, 119, 117, 116, 115, 114, 113, 112, 111, 110, 108, 106, 104, 103, 101];
const bars: DailyBar[] = closes.map((close, i) => ({
  date: `2026-11-${String(i + 1).padStart(2, '0')}`,
  open: close,
  high: close + 1,
  low: close - 1,
  close,
  volume: 1000,
}));

const levels: DipLevel[] = [
  { id: 'a', watchId: 'w', step: 1, kind: 'drawdown_pct', value: 20, shares: 1, status: 'pending', boughtPrice: null, reachedAt: null },
  { id: 'b', watchId: 'w', step: 2, kind: 'moving_average', value: 5, shares: 1, status: 'pending', boughtPrice: null, reachedAt: null },
  { id: 'c', watchId: 'w', step: 3, kind: 'price', value: 98.5, shares: 1, status: 'pending', boughtPrice: null, reachedAt: null },
  { id: 'd', watchId: 'w', step: 4, kind: 'price', value: 102, shares: 1, status: 'bought', boughtPrice: 102, reachedAt: null },
  { id: 'e', watchId: 'w', step: 5, kind: 'price', value: 90, shares: 1, status: 'pending', boughtPrice: null, reachedAt: null },
];

const cases: { name: string; basePrice: number | null; price: number; changeRate: number }[] = [
  { name: '52週高値から', basePrice: null, price: 101, changeRate: -0.02 },
  { name: '基準価格あり', basePrice: 140, price: 101, changeRate: -0.06 },
  { name: '何も起きない', basePrice: null, price: 150, changeRate: 0.01 },
];

describe('アプリと判定ジョブの判定が同じ', () => {
  for (const c of cases) {
    it(c.name, () => {
      const app = evaluateWatchAlerts({
        watchId: 'w',
        dips: resolveDips(levels, { basePrice: c.basePrice ?? recentHigh(bars), bars }, c.price),
        quote: { price: c.price, changeRate: c.changeRate, asOf: '' },
      });
      const job = server.evaluateWatchAlerts({
        watchId: 'w',
        basePrice: c.basePrice,
        dips: levels,
        bars,
        quote: { price: c.price, changeRate: c.changeRate },
      });
      const shape = (a: { kind: string; dipLevelId: string | null; targetPrice: number | null; rate: number }) => ({
        kind: a.kind,
        dip: a.dipLevelId,
        target: a.targetPrice == null ? null : Number(a.targetPrice.toFixed(6)),
        rate: Number(a.rate.toFixed(6)),
      });
      expect(job.map(shape)).toEqual(app.map(shape));
    });
  }

  it('間引きの規則', () => {
    expect(server.DefaultAlertRules).toEqual(DefaultAlertRules);
    const now = new Date('2026-12-21T09:00:00Z');
    const candidates = server.evaluateWatchAlerts({
      watchId: 'w',
      basePrice: 140,
      dips: levels,
      bars,
      quote: { price: 101, changeRate: -0.06 },
    });
    const past: PastAlert[] = [
      { kind: 'dip_reached', watchId: 'w', dipLevelId: 'a', triggeredAt: '2026-12-01T00:00:00Z' },
      { kind: 'dip_near', watchId: 'w', dipLevelId: 'c', triggeredAt: '2026-12-18T00:00:00Z' },
      { kind: 'sharp_drop', watchId: 'w', dipLevelId: null, triggeredAt: '2026-12-20T00:00:00Z' },
    ];
    const key = (a: { kind: string; dipLevelId: string | null }) => `${a.kind}:${a.dipLevelId}`;
    expect(server.dedupeAlerts(candidates, past, now).map(key)).toEqual(dedupeAlerts(candidates, past, now).map(key));
  });

  // 800 本の日足（3年高値と 200 日移動平均が出せる長さ）で、基準ごとの押し目の価格が同じになる
  const long: DailyBar[] = Array.from({ length: 800 }, (_, i) => {
    const close = 100 + 40 * Math.sin(i / 60) + i * 0.02;
    return { date: `d${String(i).padStart(4, '0')}`, open: close, high: close + 2, low: close - 2, close, volume: 1 };
  });
  for (const ref of BaseRefs) {
    it(`基準: ${ref}`, () => {
      expect(server.BaseRefDays[ref]).toBe(BaseRefDays[ref]);
      expect(server.referencePrice(ref, long)).toBe(referencePrice(ref, long));
      const price = 90;
      const app = evaluateWatchAlerts({
        watchId: 'w',
        dips: resolveDips(levels.slice(0, 1), { basePrice: referencePrice(ref, long), bars: long }, price),
        quote: { price, changeRate: 0, asOf: '' },
      });
      const job = server.evaluateWatchAlerts({ watchId: 'w', basePrice: null, baseRef: ref, dips: levels.slice(0, 1), bars: long, quote: { price, changeRate: 0 } });
      expect(job.map((a) => a.targetPrice)).toEqual(app.map((a) => a.targetPrice));
    });
  }
});

it('押し目の段の呼び名がアプリと通知で同じ', () => {
  for (const step of [1, 2, 3, 4, null]) expect(server.dipStepName(step)).toBe(dipStepName(step));
});
