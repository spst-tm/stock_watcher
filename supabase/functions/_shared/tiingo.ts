/**
 * Tiingo（米国株の過去の日足）
 * https://www.tiingo.com/documentation/end-of-day
 *
 * Finnhub の無料枠では過去の日足が取れないため、履歴の取り込みだけに使う（任意）。
 * TIINGO_API_KEY が無ければ米国株の履歴は日々の取り込みで少しずつ貯まる。
 * 無料枠は個人・社内利用のみ、再配布不可。1時間あたりの回数に上限があるので1回の実行で数銘柄ずつ進める。
 */
import { type DailyBarRow } from './types.ts';
import { normalizeDate } from './dates.ts';
import { type FetchLike, fetchWithRetry } from './http.ts';

export const TIINGO_BASE_URL = 'https://api.tiingo.com';

export type TiingoPrice = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjOpen: number;
  adjHigh: number;
  adjLow: number;
  adjClose: number;
  adjVolume: number;
  divCash: number;
  splitFactor: number;
};

/** Tiingo はクラス株の区切りにハイフンを使う（BRK.B → BRK-B） */
export function toTiingoTicker(symbol: string): string {
  return symbol.replaceAll('.', '-');
}

export function normalizeTiingoPrice(p: TiingoPrice): DailyBarRow {
  return {
    date: normalizeDate(p.date),
    open: p.adjOpen ?? p.open,
    high: p.adjHigh ?? p.high,
    low: p.adjLow ?? p.low,
    close: p.adjClose ?? p.close,
    volume: p.adjVolume != null ? Math.round(p.adjVolume) : p.volume,
  };
}

export function createTiingoClient(opts: { apiKey: string; fetch?: FetchLike }) {
  return {
    /** startDate / endDate は YYYY-MM-DD */
    async dailyPrices(symbol: string, startDate: string, endDate: string): Promise<TiingoPrice[]> {
      const query = new URLSearchParams({ startDate, endDate });
      const url = `${TIINGO_BASE_URL}/tiingo/daily/${encodeURIComponent(toTiingoTicker(symbol))}/prices?${query}`;
      const res = await fetchWithRetry(url, {
        headers: { Authorization: `Token ${opts.apiKey}`, 'Content-Type': 'application/json' },
      }, { fetch: opts.fetch });
      return await res.json() as TiingoPrice[];
    },
  };
}
