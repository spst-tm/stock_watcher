/**
 * 株価データの取得口。アプリはこのインターフェースだけを使う。
 * 実装: モック（mock.ts）と Supabase（instruments / daily_prices / news_items を読む）。
 */
import type { Fundamentals, Instrument, Market, Quote } from '../types';

/** 日足1本（Supabase の daily_prices と同じ形。価格は分割調整済み） */
export type DailyBar = {
  /** YYYY-MM-DD（取引所の現地日付） */
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
};

export interface MarketDataProvider {
  /** 銘柄をコードまたは名前で探す */
  searchInstruments(query: string, opts?: { market?: Market; limit?: number }): Promise<Instrument[]>;
  /** 現在値（instrument.id をキーにした辞書。取れなかった銘柄は含めない） */
  getQuotes(instruments: Instrument[]): Promise<Record<string, Quote>>;
  /** 日足（日付の昇順） */
  getDailyBars(instrument: Instrument, opts: { from: string; to?: string }): Promise<DailyBar[]>;
  /** 指標（instrument.id をキーにした辞書。まだ取り込んでいない銘柄は含めない） */
  getFundamentals(instruments: Instrument[]): Promise<Record<string, Fundamentals>>;
}

/** 関連ニュース1件 */
export type NewsItem = {
  id: string;
  instrumentId: string;
  title: string;
  url: string;
  source: string | null;
  publishedAt: string;
};

export interface NewsProvider {
  getNews(instruments: Instrument[], opts?: { limit?: number; since?: string }): Promise<NewsItem[]>;
}
