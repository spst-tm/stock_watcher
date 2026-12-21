/** 取り込み処理で共通に使う型 */

export type Market = 'JP' | 'US';

/** daily_prices の1行（instrument_id を除く）。価格は分割調整済み */
export type DailyBarRow = {
  /** YYYY-MM-DD（取引所の現地日付） */
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
};

/** instruments に upsert する1行 */
export type InstrumentRow = {
  market: Market;
  symbol: string;
  name: string;
  name_en: string | null;
  exchange: string | null;
  currency: 'JPY' | 'USD';
  is_active: boolean;
};

/** news_items に入れる前の1件 */
export type NewsRow = {
  title: string;
  url: string;
  source: string | null;
  /** ISO 8601 */
  publishedAt: string;
};

/** 取り込み対象の銘柄 */
export type TargetInstrument = {
  id: string;
  market: Market;
  symbol: string;
  name: string;
  history_synced_at: string | null;
};
