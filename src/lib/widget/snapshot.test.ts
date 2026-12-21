import { describe, expect, it } from 'vitest';

import type { Instrument } from '../types';
import { buildWidgetSnapshot, WidgetMaxItems, type WidgetSource } from './snapshot';

const jp = (symbol: string): Instrument => ({ id: `jp-${symbol}`, market: 'JP', symbol, name: `銘柄${symbol}`, currency: 'JPY' });
const us = (symbol: string): Instrument => ({ id: `us-${symbol}`, market: 'US', symbol, name: symbol, currency: 'USD' });
const quote = (price: number, changeRate = 0) => ({ price, changeRate, asOf: '2026-12-21' });
const now = new Date('2026-12-21T07:00:00Z');

describe('buildWidgetSnapshot', () => {
  it('到達 → 接近 → 遠い → 押し目なしの順に並べ、数える', () => {
    const sources: WidgetSource[] = [
      { watchId: 'unset', instrument: jp('1111'), quote: quote(1000), next: null },
      { watchId: 'far', instrument: jp('2222'), quote: quote(1100), next: { step: 1, targetPrice: 1000 } },
      { watchId: 'near', instrument: jp('3333'), quote: quote(1020), next: { step: 2, targetPrice: 1000 } },
      { watchId: 'reached', instrument: us('AAPL'), quote: quote(99, -0.0123), next: { step: 1, targetPrice: 100 } },
      { watchId: 'loading', instrument: jp('4444'), quote: null, next: null },
    ];
    const snap = buildWidgetSnapshot(sources, { nearThreshold: 0.03, now });
    expect(snap.items.map((i) => i.id)).toEqual(['reached', 'near', 'far', 'unset']);
    expect(snap).toMatchObject({ reached: 1, near: 1, total: 4, updatedAt: '2026-12-21T07:00:00.000Z' });
  });

  it('価格・率・押し目をアプリと同じ書式の文字にする', () => {
    const snap = buildWidgetSnapshot(
      [
        { watchId: 'a', instrument: us('AAPL'), quote: quote(99, -0.0123), next: { step: 1, targetPrice: 100 } },
        { watchId: 'b', instrument: jp('7203'), quote: quote(2600, 0.005), next: { step: 2, targetPrice: 2500 } },
      ],
      { nearThreshold: 0.03, now },
    );
    expect(snap.items[0]).toMatchObject({ price: '$99.00', change: '−1.23%', direction: 'down', status: 'reached', distance: '到達', nextDip: 'Depth Lv.1 $100.00' });
    expect(snap.items[1]).toMatchObject({ price: '¥2,600', change: '+0.50%', direction: 'up', status: 'far', distance: 'あと 4.00%', nextDip: 'Depth Lv.2 ¥2,500' });
  });

  it(`行は ${WidgetMaxItems} 件まで、数は全件で数える`, () => {
    const sources = Array.from({ length: 12 }, (_, i) => ({
      watchId: `w${i}`,
      instrument: jp(String(1000 + i)),
      quote: quote(99),
      next: { step: 1, targetPrice: 100 },
    }));
    const snap = buildWidgetSnapshot(sources, { nearThreshold: 0.03, now });
    expect(snap.items).toHaveLength(WidgetMaxItems);
    expect(snap.reached).toBe(12);
  });
});
