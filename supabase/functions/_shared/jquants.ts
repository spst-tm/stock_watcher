/**
 * J-Quants API V2（日本株）
 * https://jpx-jquants.com/ja/spec/migration-v1-v2
 *
 * - 認証は x-api-key ヘッダー（キーに有効期限はない）
 * - 銘柄コードは5桁（7203 → 72030）。末尾0を外すと一般的な4桁コードになる
 * - 日足は毎営業日 16:30 JST ごろ更新。Free プランは直近12週間が取れない
 * - レート制限: Free 5 / Light 60 / Standard 120 / Premium 500 回/分
 */
import { type DailyBarRow, type InstrumentRow } from './types.ts';
import { normalizeDate } from './dates.ts';
import { createRateLimiter, type FetchLike, fetchWithRetry } from './http.ts';

export const JQUANTS_BASE_URL = 'https://api.jquants.com/v2';

/** /equities/bars/daily の1行（使う列だけ） */
export type JQuantsBar = {
  Date: string;
  Code: string;
  O: number | null;
  H: number | null;
  L: number | null;
  C: number | null;
  Vo: number | null;
  AdjFactor: number | null;
  AdjO: number | null;
  AdjH: number | null;
  AdjL: number | null;
  AdjC: number | null;
  AdjVo: number | null;
};

/** /equities/master の1行（使う列だけ） */
export type JQuantsMasterRow = {
  Date: string;
  Code: string;
  CoName: string;
  CoNameEn: string | null;
  Mkt: string | null;
  MktNm: string | null;
};

/** 4桁コード → J-Quants の5桁コード（130A → 130A0） */
export function toJQuantsCode(symbol: string): string {
  return symbol.length === 4 ? `${symbol}0` : symbol;
}

/** J-Quants の5桁コード → 4桁コード */
export function fromJQuantsCode(code: string): string {
  return code.length === 5 && code.endsWith('0') ? code.slice(0, 4) : code;
}

/**
 * 日足を daily_prices の形にする。調整済みの値を使う（当日分は調整前と同じ値）。
 * 売買が無かった日は終値が null なので捨てる。
 */
export function normalizeJQuantsBar(
  bar: JQuantsBar,
): { symbol: string; bar: DailyBarRow; splitOnThisDay: boolean } | null {
  const close = bar.AdjC ?? bar.C;
  if (close == null) return null;
  return {
    symbol: fromJQuantsCode(bar.Code),
    bar: {
      date: normalizeDate(bar.Date),
      open: bar.AdjO ?? bar.O,
      high: bar.AdjH ?? bar.H,
      low: bar.AdjL ?? bar.L,
      close,
      volume: bar.AdjVo ?? bar.Vo,
    },
    // 調整係数が1以外 = この日に分割・併合があった。過去の履歴を取り直す合図
    splitOnThisDay: bar.AdjFactor != null && bar.AdjFactor !== 1,
  };
}

/** 市場区分コード → 表示名（プライム／スタンダード／グロースのみ取り込む） */
const LISTED_MARKETS: Record<string, string> = {
  '0111': 'プライム',
  '0112': 'スタンダード',
  '0113': 'グロース',
};

export function normalizeJQuantsMaster(row: JQuantsMasterRow): InstrumentRow | null {
  const exchange = row.Mkt ? LISTED_MARKETS[row.Mkt] : undefined;
  if (!exchange) return null;
  return {
    market: 'JP',
    symbol: fromJQuantsCode(row.Code),
    name: row.CoName,
    name_en: row.CoNameEn || null,
    exchange,
    currency: 'JPY',
    is_active: true,
  };
}

export function createJQuantsClient(opts: { apiKey: string; perMinute?: number; fetch?: FetchLike }) {
  // プランの上限より少し余裕を持たせる（既定は Light の 60 回/分）
  const wait = createRateLimiter(opts.perMinute ?? 55);

  async function getAll<T>(path: string, params: Record<string, string>): Promise<T[]> {
    const out: T[] = [];
    let paginationKey: string | undefined;
    do {
      const query = new URLSearchParams(params);
      if (paginationKey) query.set('pagination_key', paginationKey);
      await wait();
      const res = await fetchWithRetry(`${JQUANTS_BASE_URL}${path}?${query}`, {
        headers: { 'x-api-key': opts.apiKey },
      }, { fetch: opts.fetch });
      const payload = await res.json() as { data?: T[]; pagination_key?: string };
      out.push(...(payload.data ?? []));
      paginationKey = payload.pagination_key || undefined;
    } while (paginationKey);
    return out;
  }

  return {
    /** 日足。date 指定で全銘柄の1日分、code 指定で1銘柄の期間分 */
    dailyBars(params: { date: string } | { code: string; from?: string; to?: string }): Promise<JQuantsBar[]> {
      return getAll<JQuantsBar>('/equities/bars/daily', params as Record<string, string>);
    },
    /** 上場銘柄一覧 */
    master(): Promise<JQuantsMasterRow[]> {
      return getAll<JQuantsMasterRow>('/equities/master', {});
    },
  };
}
