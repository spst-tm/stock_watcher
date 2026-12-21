/**
 * Finnhub（米国株）
 * https://finnhub.io/docs/api
 *
 * 無料枠で使うもの: /quote（現在値と当日の四本値）、/company-news（北米企業の1年分）、/stock/symbol
 * 無料枠で使えないもの: /stock/candle（過去の日足）→ 履歴は Tiingo で補う
 * レート制限: 無料枠 60 回/分
 */
import { type DailyBarRow, type InstrumentRow, type NewsRow } from './types.ts';
import { NEW_YORK, unixToDateIn } from './dates.ts';
import { createRateLimiter, type FetchLike, fetchWithRetry } from './http.ts';

export const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

export type FinnhubQuote = {
  /** 現在値（引け後は終値） */
  c: number;
  d: number | null;
  dp: number | null;
  h: number;
  l: number;
  o: number;
  /** 前日終値 */
  pc: number;
  /** 最終更新（UNIX 秒） */
  t: number;
};

export type FinnhubNews = {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  related: string;
  source: string;
  summary: string;
  url: string;
};

export type FinnhubSymbol = {
  symbol: string;
  description: string;
  displaySymbol: string;
  type: string;
  mic: string;
  currency: string;
};

/**
 * 引け後の /quote を当日の日足にする（出来高は取れない）。
 * 存在しない銘柄は c と t が 0 で返るので null。
 */
export function quoteToDailyBar(q: FinnhubQuote): DailyBarRow | null {
  if (!q || !q.t || !q.c) return null;
  return {
    date: unixToDateIn(NEW_YORK, q.t),
    open: q.o || null,
    high: q.h || null,
    low: q.l || null,
    close: q.c,
    volume: null,
  };
}

export function normalizeFinnhubNews(n: FinnhubNews): NewsRow | null {
  if (!n.url || !n.headline || !n.datetime) return null;
  return {
    title: n.headline.trim(),
    url: n.url,
    source: n.source || null,
    publishedAt: new Date(n.datetime * 1000).toISOString(),
  };
}

const MIC_TO_EXCHANGE: Record<string, string> = {
  XNAS: 'NASDAQ',
  XNYS: 'NYSE',
  ARCX: 'NYSE Arca',
  XASE: 'NYSE American',
  BATS: 'Cboe BZX',
};

/** 普通株・ETF・ADR だけを主要取引所から取り込む（OTC などは除く） */
export function normalizeFinnhubSymbol(s: FinnhubSymbol): InstrumentRow | null {
  const exchange = MIC_TO_EXCHANGE[s.mic];
  if (!exchange) return null;
  if (!['Common Stock', 'ETP', 'ADR'].includes(s.type)) return null;
  if (!s.symbol || !s.description) return null;
  return {
    market: 'US',
    symbol: s.symbol,
    name: s.description,
    name_en: s.description,
    exchange,
    currency: 'USD',
    is_active: true,
  };
}

export function createFinnhubClient(opts: { apiKey: string; perMinute?: number; fetch?: FetchLike }) {
  const wait = createRateLimiter(opts.perMinute ?? 55);

  async function get<T>(path: string, params: Record<string, string>): Promise<T> {
    await wait();
    const query = new URLSearchParams(params);
    const res = await fetchWithRetry(`${FINNHUB_BASE_URL}${path}?${query}`, {
      headers: { 'X-Finnhub-Token': opts.apiKey },
    }, { fetch: opts.fetch });
    return await res.json() as T;
  }

  return {
    quote: (symbol: string) => get<FinnhubQuote>('/quote', { symbol }),
    /** from / to は YYYY-MM-DD */
    companyNews: (symbol: string, from: string, to: string) =>
      get<FinnhubNews[]>('/company-news', { symbol, from, to }),
    usSymbols: () => get<FinnhubSymbol[]>('/stock/symbol', { exchange: 'US' }),
  };
}
