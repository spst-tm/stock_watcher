import { assertEquals } from '@std/assert';
import {
  fetchFundamentals,
  financials,
  revenueGrowth,
  sumTrailingDividends,
  type TimeseriesResponse,
} from './fundamentals.ts';

const point = (asOfDate: string, raw: number) => ({ asOfDate, reportedValue: { raw } });

const ts: TimeseriesResponse = {
  timeseries: {
    result: [
      {
        meta: { type: ['quarterlyOperatingRevenue'] },
        quarterlyOperatingRevenue: [
          point('2025-09-30', 100),
          point('2025-12-31', 110),
          null,
          point('2026-06-30', 130),
          point('2026-09-30', 150),
        ],
      },
      {
        meta: { type: ['annualOperatingRevenue'] },
        annualOperatingRevenue: [point('2024-12-31', 300), point('2025-12-31', 400)],
      },
      {
        meta: { type: ['annualStockholdersEquity'] },
        annualStockholdersEquity: [point('2025-03-31', 40), point('2026-03-31', 50)],
      },
      {
        meta: { type: ['annualTotalAssets'] },
        annualTotalAssets: [point('2025-03-31', 100), point('2026-03-31', 125)],
      },
      { meta: { type: ['annualNetIncome'] }, annualNetIncome: [point('2026-03-31', 5)] },
    ],
  },
};

Deno.test('直近1年の配当を合計する', () => {
  const now = new Date('2026-12-21T00:00:00Z');
  const t = (iso: string) => Date.parse(iso) / 1000;
  const events = {
    a: { amount: 50, date: t('2025-12-01T00:00:00Z') }, // 1年より前
    b: { amount: 62.34, date: t('2026-03-30T00:00:00Z') },
    c: { amount: 113.56, date: t('2026-09-29T00:00:00Z') },
  };
  assertEquals(sumTrailingDividends(events, now), 175.9);
  assertEquals(sumTrailingDividends(undefined, now), 0);
});

Deno.test('売上成長率は直近四半期の前年同期比、無ければ年度', () => {
  assertEquals(revenueGrowth(ts), {
    revenue_growth: 0.5,
    revenue_growth_basis: 'quarter',
    revenue_as_of: '2026-09-30',
  });
  const annualOnly: TimeseriesResponse = { timeseries: { result: [ts.timeseries!.result![1]] } };
  assertEquals(revenueGrowth(annualOnly), {
    revenue_growth: 0.3333,
    revenue_growth_basis: 'year',
    revenue_as_of: '2025-12-31',
  });
  assertEquals(revenueGrowth({}), { revenue_growth: null, revenue_growth_basis: null, revenue_as_of: null });
});

Deno.test('自己資本比率と ROE は同じ年度で割る', () => {
  assertEquals(financials(ts), { equity_ratio: 0.4, roe: 0.1, financials_as_of: '2026-03-31' });
  assertEquals(financials({}), { equity_ratio: null, roe: null, financials_as_of: null });
});

Deno.test('fetchFundamentals はチャートと時系列を組み合わせる', async () => {
  const urls: string[] = [];
  const fakeFetch = (url: string) => {
    urls.push(url);
    const body = url.includes('/chart/')
      ? { chart: { result: [{ events: { dividends: { x: { amount: 10, date: Date.parse('2026-06-01') / 1000 } } } }] } }
      : ts;
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  };
  const row = await fetchFundamentals('8591.T', { fetch: fakeFetch, now: new Date('2026-12-21T00:00:00Z') });
  assertEquals(row.dividend_ttm, 10);
  assertEquals(row.revenue_growth, 0.5);
  assertEquals(row.equity_ratio, 0.4);
  assertEquals(urls.length, 2);
  assertEquals(urls[0].includes('events=div'), true);
});
