/**
 * 画面確認用のサンプルデータ。Supabase と株価 API につないだら消す。
 * 価格は実在の値ではない。
 */
import type { Instrument, Quote } from '@/lib/types';

export type SampleWatchItem = {
  instrument: Instrument;
  quote: Quote;
  /** 古い順の終値（先頭が前日終値） */
  series: number[];
  /** 次の押し目の価格 */
  nextDip: number | null;
  /** 何段目の押し目か */
  nextDipStep: number | null;
};

export type SampleWatchlist = { id: string; name: string; items: SampleWatchItem[] };

const asOf = '2026-12-18T15:30:00+09:00';

/** 前日終値から今日の価格まで、決まった形でゆらぐ折れ線を作る（ランダムウォークを終値に合わせて補正） */
function walk(seed: number, prevClose: number, price: number, points = 40): number[] {
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280 - 0.5;
  };
  const step = prevClose * 0.003;
  const raw: number[] = [0];
  for (let i = 1; i < points; i++) raw.push(raw[i - 1] + rand() * step);
  const drift = raw[points - 1];
  return raw.map((v, i) => {
    const t = i / (points - 1);
    return prevClose + (price - prevClose) * t + (v - drift * t);
  });
}

function item(
  seed: number,
  instrument: Instrument,
  price: number,
  changeRate: number,
  nextDip: number | null,
  nextDipStep: number | null,
): SampleWatchItem {
  const prevClose = price / (1 + changeRate);
  return {
    instrument,
    quote: { price, changeRate, asOf },
    series: walk(seed, prevClose, price),
    nextDip,
    nextDipStep,
  };
}

export const sampleWatchlists: SampleWatchlist[] = [
  {
    id: 'jp-core',
    name: '日本株・長期',
    items: [
      item(11, { id: '1', market: 'JP', symbol: '7203', name: 'トヨタ自動車', currency: 'JPY' }, 2845, -0.0123, 2700, 1),
      item(23, { id: '2', market: 'JP', symbol: '6758', name: 'ソニーグループ', currency: 'JPY' }, 3512, 0.0087, 3300, 1),
      item(37, { id: '3', market: 'JP', symbol: '8306', name: '三菱UFJ', currency: 'JPY' }, 1890.5, -0.0241, 1900, 2),
    ],
  },
  {
    id: 'us-tech',
    name: '米国テック',
    items: [
      item(41, { id: '4', market: 'US', symbol: 'AAPL', name: 'Apple', currency: 'USD' }, 241.18, 0.0042, 236, 1),
      item(53, { id: '5', market: 'US', symbol: 'NVDA', name: 'NVIDIA', currency: 'USD' }, 138.25, 0.0312, null, null),
      item(67, { id: '6', market: 'US', symbol: 'MSFT', name: 'Microsoft', currency: 'USD' }, 431.6, -0.0058, 400, 1),
    ],
  },
];
