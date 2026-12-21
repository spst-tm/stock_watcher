/**
 * 開発用のモック。データ担当の実装がつながるまで、画面とロジックはこれで動かす。
 * 価格は実在の値ではない。同じ日付なら同じ値を返す（乱数は銘柄コードと日付から決める）。
 */
import type { Fundamentals, Instrument, Market, Quote } from '../types';
import type { DailyBar, MarketDataProvider } from './types';

type Seed = { market: Market; symbol: string; name: string; kana?: string; price: number };

const seeds: Seed[] = [
  { market: 'JP', symbol: '7203', name: 'トヨタ自動車', kana: 'とよた', price: 2845 },
  { market: 'JP', symbol: '6758', name: 'ソニーグループ', kana: 'そにー', price: 3512 },
  { market: 'JP', symbol: '8306', name: '三菱UFJフィナンシャル・グループ', kana: 'みつびしゆーえふじぇい', price: 1890.5 },
  { market: 'JP', symbol: '9984', name: 'ソフトバンクグループ', kana: 'そふとばんく', price: 9120 },
  { market: 'JP', symbol: '6861', name: 'キーエンス', kana: 'きーえんす', price: 64200 },
  { market: 'JP', symbol: '8035', name: '東京エレクトロン', kana: 'とうきょうえれくとろん', price: 24850 },
  { market: 'JP', symbol: '9432', name: '日本電信電話', kana: 'えぬてぃてぃ NTT', price: 152.3 },
  { market: 'JP', symbol: '7974', name: '任天堂', kana: 'にんてんどう', price: 10870 },
  { market: 'JP', symbol: '4063', name: '信越化学工業', kana: 'しんえつかがく', price: 5480 },
  { market: 'JP', symbol: '9983', name: 'ファーストリテイリング', kana: 'ゆにくろ', price: 51200 },
  { market: 'JP', symbol: '6098', name: 'リクルートホールディングス', kana: 'りくるーと', price: 9650 },
  { market: 'JP', symbol: '8058', name: '三菱商事', kana: 'みつびししょうじ', price: 2710 },
  { market: 'US', symbol: 'AAPL', name: 'Apple', price: 241.18 },
  { market: 'US', symbol: 'MSFT', name: 'Microsoft', price: 452.6 },
  { market: 'US', symbol: 'NVDA', name: 'NVIDIA', price: 138.25 },
  { market: 'US', symbol: 'GOOGL', name: 'Alphabet', price: 189.4 },
  { market: 'US', symbol: 'AMZN', name: 'Amazon.com', price: 221.7 },
  { market: 'US', symbol: 'META', name: 'Meta Platforms', price: 612.3 },
  { market: 'US', symbol: 'TSLA', name: 'Tesla', price: 402.9 },
  { market: 'US', symbol: 'AVGO', name: 'Broadcom', price: 231.5 },
  { market: 'US', symbol: 'COST', name: 'Costco Wholesale', price: 948.2 },
  { market: 'US', symbol: 'V', name: 'Visa', price: 318.4 },
  { market: 'US', symbol: 'VOO', name: 'Vanguard S&P 500 ETF', price: 548.1 },
  { market: 'US', symbol: 'BRK.B', name: 'Berkshire Hathaway', price: 462.7 },
];

export const mockInstruments: Instrument[] = seeds.map((s) => ({
  id: `${s.market}:${s.symbol}`,
  market: s.market,
  symbol: s.symbol,
  name: s.name,
  currency: s.market === 'JP' ? 'JPY' : 'USD',
}));

const seedById = new Map(seeds.map((s) => [`${s.market}:${s.symbol}`, s]));

/** 文字列から 0..1 の決定的な乱数を作る */
function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

function toDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function roundPrice(value: number, market: Market): number {
  // 日本株は 0.1 円、米国株は 0.01 ドル刻み
  return market === 'JP' ? Math.round(value * 10) / 10 : Math.round(value * 100) / 100;
}

/** 基準日から過去 n 営業日（平日）の日付を昇順で返す */
function businessDays(end: Date, n: number): string[] {
  const days: string[] = [];
  const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  while (days.length < n) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) days.push(toDate(d));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return days.reverse();
}

/** 最新の終値が seed.price になるように、過去へさかのぼるランダムウォークを作る */
function buildBars(seed: Seed, today: Date, count: number): DailyBar[] {
  const dates = businessDays(today, count);
  const id = `${seed.market}:${seed.symbol}`;
  // 銘柄ごとに今日の値を少しずらす（日替わりで動いて見えるように）
  const todayShift = (hash01(`${id}:${dates[dates.length - 1]}`) - 0.5) * 0.06;
  const closes: number[] = new Array(count);
  closes[count - 1] = seed.price * (1 + todayShift);
  for (let i = count - 1; i > 0; i--) {
    const r = (hash01(`${id}:${dates[i]}:r`) - 0.5) * 0.04; // 1日 ±2%
    closes[i - 1] = closes[i] / (1 + r);
  }
  return dates.map((date, i) => {
    const close = roundPrice(closes[i], seed.market);
    const prev = i > 0 ? closes[i - 1] : close;
    const wiggle = hash01(`${id}:${date}:w`) * 0.01;
    return {
      date,
      open: roundPrice(prev, seed.market),
      high: roundPrice(Math.max(prev, close) * (1 + wiggle), seed.market),
      low: roundPrice(Math.min(prev, close) * (1 - wiggle), seed.market),
      close,
      volume: Math.round(1_000_000 * (0.5 + hash01(`${id}:${date}:v`))),
    };
  });
}

/** 日本語の検索用に、カタカナをひらがなにそろえて小文字にする */
function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export class MockMarketDataProvider implements MarketDataProvider {
  /** テストで日付を固定できるようにする */
  constructor(private readonly now: () => Date = () => new Date()) {}

  async searchInstruments(query: string, opts?: { market?: Market; limit?: number }): Promise<Instrument[]> {
    const q = normalize(query.trim());
    const limit = opts?.limit ?? 20;
    return mockInstruments
      .filter((inst) => !opts?.market || inst.market === opts.market)
      .filter((inst) => {
        if (!q) return true;
        const seed = seedById.get(inst.id)!;
        return [inst.symbol, inst.name, seed.kana ?? ''].some((t) => normalize(t).includes(q));
      })
      .slice(0, limit);
  }

  async getQuotes(instruments: Instrument[]): Promise<Record<string, Quote>> {
    const result: Record<string, Quote> = {};
    for (const inst of instruments) {
      const seed = seedById.get(inst.id);
      if (!seed) continue;
      const bars = buildBars(seed, this.now(), 2);
      const [prev, last] = bars;
      result[inst.id] = {
        price: last.close,
        changeRate: last.close / prev.close - 1,
        asOf: `${last.date}T${inst.market === 'JP' ? '15:30:00+09:00' : '16:00:00-05:00'}`,
      };
    }
    return result;
  }

  async getDailyBars(instrument: Instrument, opts: { from: string; to?: string }): Promise<DailyBar[]> {
    const seed = seedById.get(instrument.id);
    if (!seed) return [];
    // 最大 2 年分を作ってから期間で絞る
    return buildBars(seed, this.now(), 520).filter(
      (bar) => bar.date >= opts.from && (!opts.to || bar.date <= opts.to),
    );
  }

  /** 指標もサンプル（銘柄コードから決める。ETF は決算が無いので配当だけ） */
  async getFundamentals(instruments: Instrument[]): Promise<Record<string, Fundamentals>> {
    const out: Record<string, Fundamentals> = {};
    for (const inst of instruments) {
      const seed = seedById.get(inst.id);
      if (!seed) continue;
      const r = (k: string) => hash01(`${inst.id}:${k}`);
      const isEtf = /ETF/.test(seed.name);
      const yieldRate = r('div') < 0.25 ? 0 : 0.005 + r('yield') * 0.045;
      out[inst.id] = {
        dividendTtm: Math.round(seed.price * yieldRate * 100) / 100,
        revenueGrowth: isEtf ? null : Math.round((r('growth') * 0.6 - 0.05) * 1000) / 1000,
        revenueGrowthBasis: isEtf ? null : 'quarter',
        equityRatio: isEtf ? null : Math.round((0.15 + r('equity') * 0.6) * 1000) / 1000,
        roe: isEtf ? null : Math.round((r('roe') * 0.3 - 0.02) * 1000) / 1000,
        updatedAt: this.now().toISOString(),
      };
    }
    return out;
  }
}
