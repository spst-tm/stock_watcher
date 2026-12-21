/**
 * リストのカテゴリと、カテゴリごとに一覧で見る指標（React に依存しない）。
 *
 * 配当       → 配当利回り（直近1年の配当 ÷ 現在値）と年間配当
 * 優待       → 優待の内容と、もらうのに必要な株数・金額
 * ハイグロース → 売上成長率（直近四半期の前年同期比）と ROE
 * 安定       → 自己資本比率と値動きの大きさ（1年の日次変動の年率）
 * なし       → 52週高値からの下落率
 */
import { formatPrice } from './format';
import type { DailyBar } from './market-data/types';
import { perkOf } from './perks';
import type { Fundamentals, Instrument, ListCategory, Watchlist } from './types';

export const ListCategories: ListCategory[] = ['dividend', 'perks', 'growth', 'stable'];

export const CategoryLabel: Record<ListCategory, string> = {
  dividend: '配当',
  perks: '優待',
  growth: 'ハイグロース',
  stable: '安定',
};

/** カテゴリが決まっていないリストを名前から推測する（「日本 安定高配当株」→ 配当） */
export function inferCategory(name: string): ListCategory | null {
  if (/優待/.test(name)) return 'perks';
  if (/配当|インカム/.test(name)) return 'dividend';
  if (/グロース|成長|テック|最先端|FANG|AI|ハイテク/i.test(name)) return 'growth';
  if (/安定|大手|ディフェンシブ|大型/.test(name)) return 'stable';
  return null;
}

/** リストのカテゴリ（決めていなければ名前から推測） */
export function categoryOf(list: Pick<Watchlist, 'name' | 'category'>): ListCategory | null {
  return list.category !== undefined && list.category !== null ? list.category : inferCategory(list.name);
}

/** 1年の日次変動（対数収益率の標準偏差）を年率にする。0.3 = 年 30% くらい動く */
export function annualVolatility(bars: DailyBar[], days = 250): number | null {
  const closes = bars.slice(-(days + 1)).map((b) => b.close).filter((c) => c > 0);
  if (closes.length < 21) return null;
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) returns.push(Math.log(closes[i] / closes[i - 1]));
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance * 252);
}

export type MetricTone = 'gain' | 'loss' | 'muted' | null;

/** 一覧に出す指標1つ */
export type Metric = { label: string; value: string; tone?: MetricTone };

export type MetricInput = {
  instrument: Instrument;
  price: number | null;
  fundamentals: Fundamentals | null;
  bars: DailyBar[];
  high52: number | null;
};

const pct = (rate: number, digits = 1) => `${(rate * 100).toFixed(digits)}%`.replace('-', '−');
const signedPct = (rate: number, digits = 1) => `${rate > 0 ? '+' : rate < 0 ? '−' : ''}${Math.abs(rate * 100).toFixed(digits)}%`;

const WAITING: Metric = { label: '指標', value: '取り込み待ち', tone: 'muted' };

/** カテゴリに合わせた指標（左から大事な順、最大2つ） */
export function categoryMetrics(category: ListCategory | null, input: MetricInput): Metric[] {
  const { instrument, price, fundamentals: f, bars, high52 } = input;
  switch (category) {
    case 'dividend': {
      if (!f || f.dividendTtm == null || !price) return [WAITING];
      if (f.dividendTtm === 0) return [{ label: '配当', value: '無配', tone: 'muted' }];
      return [
        { label: '利回り', value: pct(f.dividendTtm / price, 2) },
        { label: '年間', value: formatPrice(f.dividendTtm, instrument.currency) },
      ];
    }
    case 'perks': {
      const perk = perkOf(instrument.market, instrument.symbol);
      if (!perk) return [{ label: '優待', value: instrument.market === 'JP' ? '情報なし' : 'なし', tone: 'muted' }];
      if (perk.minShares == null) return [{ label: '優待', value: perk.summary, tone: 'muted' }];
      return [
        { label: '優待', value: perk.summary },
        {
          label: `${perk.minShares}株`,
          value: price ? formatPrice(Math.round(price * perk.minShares), instrument.currency) : '—',
        },
      ];
    }
    case 'growth': {
      if (!f) return [WAITING];
      if (f.revenueGrowth == null) return [{ label: '売上成長', value: '—', tone: 'muted' }];
      const out: Metric[] = [
        {
          label: f.revenueGrowthBasis === 'year' ? '売上成長（前年比）' : '売上成長',
          value: signedPct(f.revenueGrowth, 0),
          tone: f.revenueGrowth >= 0 ? 'gain' : 'loss',
        },
      ];
      if (f.roe != null) out.push({ label: 'ROE', value: pct(f.roe, 0) });
      return out;
    }
    case 'stable': {
      const vol = annualVolatility(bars);
      const out: Metric[] = [];
      if (f?.equityRatio != null) out.push({ label: '自己資本比率', value: pct(f.equityRatio, 0) });
      if (vol != null) out.push({ label: '値動き', value: `年${pct(vol, 0)}` });
      return out.length ? out : [WAITING];
    }
    default: {
      if (!price || !high52) return [];
      return [{ label: '高値から', value: signedPct(price / high52 - 1) }];
    }
  }
}
