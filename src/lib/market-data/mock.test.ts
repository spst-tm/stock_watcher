import { describe, expect, it } from 'vitest';

import { MockMarketDataProvider, mockInstruments } from './mock';

const provider = new MockMarketDataProvider(() => new Date('2026-12-21T07:00:00Z'));
const toyota = mockInstruments.find((i) => i.id === 'JP:7203')!;

describe('MockMarketDataProvider', () => {
  it('コード・名前・ひらがなで検索できる', async () => {
    expect((await provider.searchInstruments('7203')).map((i) => i.id)).toEqual(['JP:7203']);
    expect((await provider.searchInstruments('トヨタ')).map((i) => i.id)).toEqual(['JP:7203']);
    expect((await provider.searchInstruments('aapl')).map((i) => i.id)).toEqual(['US:AAPL']);
    expect((await provider.searchInstruments('', { market: 'US' })).every((i) => i.market === 'US')).toBe(true);
  });

  it('現在値は日足の最後の終値と一致する', async () => {
    const quotes = await provider.getQuotes([toyota]);
    const bars = await provider.getDailyBars(toyota, { from: '2026-01-01' });
    expect(bars.length).toBeGreaterThan(200);
    expect(bars.map((b) => b.date)).toEqual([...bars.map((b) => b.date)].sort());
    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2];
    expect(quotes[toyota.id].price).toBe(last.close);
    expect(quotes[toyota.id].changeRate).toBeCloseTo(last.close / prev.close - 1);
  });
});
