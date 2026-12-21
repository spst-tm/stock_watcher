/**
 * 画面確認用のサンプルデータ。Supabase と株価 API につないだら消す。
 * 価格は実在の値ではない。
 */
import type { Instrument, Quote } from '@/lib/types';

export type SampleWatchItem = {
  instrument: Instrument;
  quote: Quote;
  /** 次の押し目の価格 */
  nextDip: number | null;
  /** 何段目の押し目か */
  nextDipStep: number | null;
};

export type SampleWatchlist = { id: string; name: string; items: SampleWatchItem[] };

const asOf = '2026-12-18T15:30:00+09:00';

export const sampleWatchlists: SampleWatchlist[] = [
  {
    id: 'jp-core',
    name: '日本株・長期',
    items: [
      {
        instrument: { id: '1', market: 'JP', symbol: '7203', name: 'トヨタ自動車', currency: 'JPY' },
        quote: { price: 2845, changeRate: -0.0123, asOf },
        nextDip: 2700,
        nextDipStep: 1,
      },
      {
        instrument: { id: '2', market: 'JP', symbol: '6758', name: 'ソニーグループ', currency: 'JPY' },
        quote: { price: 3512, changeRate: 0.0087, asOf },
        nextDip: 3300,
        nextDipStep: 1,
      },
      {
        instrument: { id: '3', market: 'JP', symbol: '8306', name: '三菱UFJフィナンシャル・グループ', currency: 'JPY' },
        quote: { price: 1890.5, changeRate: -0.0241, asOf },
        nextDip: 1900,
        nextDipStep: 2,
      },
    ],
  },
  {
    id: 'us-tech',
    name: '米国テック',
    items: [
      {
        instrument: { id: '4', market: 'US', symbol: 'AAPL', name: 'Apple', currency: 'USD' },
        quote: { price: 241.18, changeRate: 0.0042, asOf },
        nextDip: 236,
        nextDipStep: 1,
      },
      {
        instrument: { id: '5', market: 'US', symbol: 'NVDA', name: 'NVIDIA', currency: 'USD' },
        quote: { price: 138.25, changeRate: 0, asOf },
        nextDip: null,
        nextDipStep: null,
      },
    ],
  },
];
