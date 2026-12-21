import { describe, expect, it } from 'vitest';

import { dedupeAlerts, evaluateWatchAlerts, type PastAlert } from './alerts';
import { resolveDips } from './dips';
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

const dips = (price: number, levels = [level({ step: 1, value: 100 }), level({ step: 2, value: 90 })]) =>
  resolveDips(levels, { basePrice: null }, price);

const quote = (price: number, changeRate = 0) => ({ price, changeRate, asOf: '2026-12-21T15:30:00+09:00' });

describe('evaluateWatchAlerts', () => {
  it('到達と接近を段ごとに出す', () => {
    const out = evaluateWatchAlerts({ watchId: 'w', dips: dips(92), quote: quote(92) });
    expect(out.map((a) => [a.kind, a.step])).toEqual([
      ['dip_reached', 1],
      ['dip_near', 2],
    ]);
  });

  it('購入済みの段は出さない', () => {
    const out = evaluateWatchAlerts({
      watchId: 'w',
      dips: dips(95, [level({ status: 'bought' })]),
      quote: quote(95),
    });
    expect(out).toEqual([]);
  });

  it('前日比 −5% 以下で急落', () => {
    const out = evaluateWatchAlerts({ watchId: 'w', dips: [], quote: quote(95, -0.06) });
    expect(out.map((a) => a.kind)).toEqual(['sharp_drop']);
  });
});

describe('dedupeAlerts', () => {
  const now = new Date('2026-12-21T07:00:00Z');
  const candidates = evaluateWatchAlerts({ watchId: 'w', dips: dips(92), quote: quote(92, -0.06) });

  it('初回はすべて出す', () => {
    expect(dedupeAlerts(candidates, [], now)).toHaveLength(3);
  });

  it('同じ段の到達は一度だけ、接近は7日に一度、急落は20時間に一度', () => {
    const past: PastAlert[] = [
      { kind: 'dip_reached', watchId: 'w', dipLevelId: 'd1', triggeredAt: '2026-11-01T00:00:00Z' },
      { kind: 'dip_near', watchId: 'w', dipLevelId: 'd2', triggeredAt: '2026-12-18T07:00:00Z' },
      { kind: 'sharp_drop', watchId: 'w', dipLevelId: null, triggeredAt: '2026-12-20T07:00:00Z' },
    ];
    expect(dedupeAlerts(candidates, past, now)).toEqual([candidates[2]]);
  });

  it('接近は期間が過ぎればまた出す。到達済みの段の接近は出さない', () => {
    const past: PastAlert[] = [{ kind: 'dip_near', watchId: 'w', dipLevelId: 'd2', triggeredAt: '2026-12-01T00:00:00Z' }];
    expect(dedupeAlerts(candidates, past, now).map((a) => a.kind)).toContain('dip_near');
    const reached: PastAlert[] = [{ kind: 'dip_reached', watchId: 'w', dipLevelId: 'd2', triggeredAt: '2026-12-01T00:00:00Z' }];
    const near = evaluateWatchAlerts({ watchId: 'w', dips: dips(92), quote: quote(92) }).filter((a) => a.kind === 'dip_near');
    expect(dedupeAlerts(near, reached, now)).toEqual([]);
  });
});
