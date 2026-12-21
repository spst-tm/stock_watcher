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

/** 優先度 */
export type Priority = 'high' | 'medium' | 'low';

/** ユーザーがウォッチしている銘柄（押し目はここにぶら下がる。1銘柄を複数リストに入れられる） */
export type Watch = {
  id: string;
  instrumentId: string;
  note: string | null;
  priority: Priority;
  /** 下落率で決める押し目の基準価格。null なら直近52週の高値を使う */
  basePrice: number | null;
  createdAt: string;
};

/** リスト（カテゴリ） */
export type Watchlist = {
  id: string;
  name: string;
  sortOrder: number;
};

/** リストとウォッチの対応（多対多） */
export type WatchlistEntry = {
  watchlistId: string;
  watchId: string;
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
  /** kind=price: 価格 / drawdown_pct: 基準価格からの下落率(%) / moving_average: 期間（日） */
  value: number;
  /** この段で買う予定の株数 */
  shares: number | null;
  /** 保存している状態。「到達」は株価から判定するので、保存するのは pending / bought / skipped */
  status: DipStoredStatus;
  /** 購入済みにしたときの実際の取得単価（未入力なら押し目の価格で試算する） */
  boughtPrice: number | null;
  reachedAt: string | null;
};

export type DipStoredStatus = 'pending' | 'bought' | 'skipped';
/** 画面に出す状態（未到達・到達・購入済み・スキップ） */
export type DipStatus = 'pending' | 'reached' | 'bought' | 'skipped';

/** アラートの種類 */
export type AlertKind = 'dip_reached' | 'dip_near' | 'sharp_drop';

export type Quote = {
  price: number;
  /** 前日比（率, 0.012 = +1.2%） */
  changeRate: number;
  asOf: string;
};
