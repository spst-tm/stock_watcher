/**
 * Yahoo Finance のチャート API（日本株の日足、米国株の履歴）
 *
 * 無料・キー不要。ただし公式に公開された API ではないため、
 * - 予告なく仕様が変わったり、止まったりすることがある
 * - クラウドの IP から大量に呼ぶと 429 で弾かれやすい → 間隔をあけて少しずつ取る
 * - 利用規約上は個人利用の範囲にとどめる（取得したデータを再配布しない）
 *
 * 終値などは分割調整済み（配当調整はしない）で返る。日足の時刻は取引所の現地時間の始値時刻。
 */
import { type DailyBarRow } from './types.ts';
import { unixToDateIn } from './dates.ts';
import { createRateLimiter, type FetchLike, fetchWithRetry } from './http.ts';

export const YAHOO_CHART_URL = 'https://query1.finance.yahoo.com/v8/finance/chart';

export type YahooChartResult = {
  meta: { symbol: string; currency?: string; exchangeTimezoneName?: string };
  timestamp?: number[];
  indicators: {
    quote: {
      open?: (number | null)[];
      high?: (number | null)[];
      low?: (number | null)[];
      close?: (number | null)[];
      volume?: (number | null)[];
    }[];
  };
  events?: { splits?: Record<string, { date: number; numerator: number; denominator: number }> };
};

export type YahooChartResponse = {
  chart: { result: YahooChartResult[] | null; error: { code: string; description: string } | null };
};

/** アプリの銘柄コード → Yahoo のティッカー（7203 → 7203.T、BRK.B → BRK-B） */
export function toYahooTicker(market: 'JP' | 'US', symbol: string): string {
  return market === 'JP' ? `${symbol}.T` : symbol.replaceAll('.', '-');
}

/** 小数の誤差（2845.0000001 など）を丸める */
const round = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10000) / 10000);

/**
 * チャートの応答を日足にする。終値が無い行（売買なし・取引時間中の欠け）は捨てる。
 * splitDates は期間中に分割・併合があった日（取引所の現地日付）。
 */
export function normalizeYahooChart(res: YahooChartResult): { bars: DailyBarRow[]; splitDates: string[] } {
  const tz = res.meta.exchangeTimezoneName ?? 'UTC';
  const q = res.indicators.quote[0] ?? {};
  const byDate = new Map<string, DailyBarRow>();
  (res.timestamp ?? []).forEach((t, i) => {
    const close = round(q.close?.[i]);
    if (close == null) return;
    const date = unixToDateIn(tz, t);
    // 同じ日付が2本来ることがある（当日分の途中値）。後の行で上書きする
    byDate.set(date, {
      date,
      open: round(q.open?.[i]),
      high: round(q.high?.[i]),
      low: round(q.low?.[i]),
      close,
      volume: q.volume?.[i] ?? null,
    });
  });
  const splitDates = Object.values(res.events?.splits ?? {}).map((s) => unixToDateIn(tz, s.date)).sort();
  return { bars: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), splitDates };
}

export function createYahooClient(opts: { perMinute?: number; fetch?: FetchLike } = {}) {
  const wait = createRateLimiter(opts.perMinute ?? 30);
  return {
    /** range: 1mo / 3mo / 1y / 2y など */
    async dailyChart(ticker: string, range: string): Promise<YahooChartResult | null> {
      await wait();
      const query = new URLSearchParams({ range, interval: '1d', events: 'splits', includePrePost: 'false' });
      const res = await fetchWithRetry(`${YAHOO_CHART_URL}/${encodeURIComponent(ticker)}?${query}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; stock-watcher/1.0)', Accept: 'application/json' },
      }, { fetch: opts.fetch, baseDelayMs: 3000 });
      const body = await res.json() as YahooChartResponse;
      return body.chart.result?.[0] ?? null;
    },
  };
}
