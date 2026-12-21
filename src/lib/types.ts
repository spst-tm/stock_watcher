/**
 * ドメインの型（Supabase のテーブルと対応）。
 * スキーマが固まったら `npx supabase gen types typescript` の生成型に置き換える。
 */

export type Market = 'JP' | 'US';
export type Currency = 'JPY' | 'USD';

/** 銘柄 */
export type Instrument = {
  id: string;
  market: Market;
  /** 証券コード（日本株: 7203、米国株: AAPL） */
  symbol: string;
  name: string;
  currency: Currency;
};

/** ユーザーがウォッチしている銘柄（押し目はここにぶら下がる。1銘柄を複数リストに入れられる） */
export type Watch = {
  id: string;
  instrumentId: string;
  note: string | null;
};

/** リスト（カテゴリ） */
export type Watchlist = {
  id: string;
  name: string;
  sortOrder: number;
};

/** 押し目の決め方 */
export type DipKind = 'price' | 'drawdown_pct' | 'moving_average';

/** 段階的な押し目の1段 */
export type DipLevel = {
  id: string;
  watchId: string;
  /** 1段目, 2段目, ... */
  step: number;
  kind: DipKind;
  /** kind=price: 価格 / drawdown_pct: 高値からの下落率(%) / moving_average: 期間（日） */
  value: number;
  /** この段で買う予定の金額（予算） */
  budget: number | null;
  reachedAt: string | null;
};

/** ウォッチ中の銘柄の表示用スナップショット */
/** アラートの種類 */
export type AlertKind = 'dip_reached' | 'dip_near' | 'sharp_drop';

export type Quote = {
  price: number;
  /** 前日比（率, 0.012 = +1.2%） */
  changeRate: number;
  asOf: string;
};
