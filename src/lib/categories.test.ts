import { describe, expect, it } from 'vitest';

import { annualVolatility, categoryMetrics, categoryOf, inferCategory, type MetricInput } from './categories';
import type { DailyBar } from './market-data/types';
import { Perks } from './perks';
import type { Fundamentals, Instrument } from './types';
import { ListPresets } from './watch-store/presets';

const jp = (symbol: string): Instrument => ({ id: `JP:${symbol}`, market: 'JP', symbol, name: symbol, currency: 'JPY' });
const us = (symbol: string): Instrument => ({ id: `US:${symbol}`, market: 'US', symbol, name: symbol, currency: 'USD' });

const f = (patch: Partial<Fundamentals> = {}): Fundamentals => ({
  dividendTtm: null,
  revenueGrowth: null,
  revenueGrowthBasis: null,
  equityRatio: null,
  roe: null,
  updatedAt: null,
  ...patch,
});

const bars = (closes: number[]): DailyBar[] =>
  closes.map((close, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, open: null, high: null, low: null, close, volume: null }));

const input = (patch: Partial<MetricInput>): MetricInput => ({
  instrument: jp('8591'),
  price: 5000,
  fundamentals: null,
  bars: [],
  high52: null,
  ...patch,
});

describe('カテゴリ', () => {
  it('リスト名から推測する（優待 → 配当 → グロース → 安定の順に見る）', () => {
    expect(inferCategory('日本 優待株')).toBe('perks');
    expect(inferCategory('日本 安定高配当株')).toBe('dividend');
    expect(inferCategory('米国株 最先端テック')).toBe('growth');
    expect(inferCategory('米国株 FANG系')).toBe('growth');
    expect(inferCategory('米国株 大手')).toBe('stable');
    expect(inferCategory('レバレッジETF')).toBeNull();
  });

  it('決めたカテゴリは名前より優先する', () => {
    expect(categoryOf({ name: '日本 優待株', category: 'dividend' })).toBe('dividend');
    expect(categoryOf({ name: '日本 優待株', category: null })).toBe('perks');
  });

  it('テンプレートのリストは名前の推測と同じカテゴリを持つ', () => {
    for (const p of ListPresets) expect(p.category).toBe(inferCategory(p.name));
  });

  it('優待テンプレートの銘柄はすべて優待データがある', () => {
    const perks = ListPresets.find((p) => p.category === 'perks')!;
    for (const item of perks.items) expect(Perks[item.symbol], item.symbol).toBeDefined();
  });
});

describe('指標', () => {
  it('配当: 利回りは直近1年の配当 ÷ 現在値', () => {
    expect(categoryMetrics('dividend', input({ fundamentals: f({ dividendTtm: 175.9 }) }))).toEqual([
      { label: '利回り', value: '3.52%' },
      { label: '年間', value: '¥175.9' },
    ]);
    expect(categoryMetrics('dividend', input({ fundamentals: f({ dividendTtm: 0 }) }))[0].value).toBe('無配');
    expect(categoryMetrics('dividend', input({}))[0].value).toBe('取り込み待ち');
  });

  it('優待: 内容と必要株数ぶんの金額', () => {
    expect(categoryMetrics('perks', input({ instrument: jp('4661'), price: 2500 }))).toEqual([
      { label: '優待', value: '1デーパスポート 1枚' },
      { label: '500株', value: '¥1,250,000' },
    ]);
    expect(categoryMetrics('perks', input({ instrument: jp('9999') }))[0].value).toBe('情報なし');
    expect(categoryMetrics('perks', input({ instrument: us('AAPL') }))[0].value).toBe('なし');
  });

  it('ハイグロース: 売上成長率と ROE', () => {
    const m = categoryMetrics('growth', input({ instrument: us('IONQ'), fundamentals: f({ revenueGrowth: 3.36, revenueGrowthBasis: 'quarter', roe: -0.134 }) }));
    expect(m).toEqual([
      { label: '売上成長', value: '+336%', tone: 'gain' },
      { label: 'ROE', value: '−13%' },
    ]);
  });

  it('安定: 自己資本比率と値動き', () => {
    const closes = Array.from({ length: 60 }, (_, i) => 100 * (i % 2 ? 1.01 : 1));
    const m = categoryMetrics('stable', input({ fundamentals: f({ equityRatio: 0.249 }), bars: bars(closes) }));
    expect(m[0]).toEqual({ label: '自己資本比率', value: '25%' });
    expect(m[1].label).toBe('値動き');
  });

  it('なし: 52週高値からの下落率', () => {
    expect(categoryMetrics(null, input({ price: 90, high52: 100 }))).toEqual([{ label: '高値から', value: '−10.0%' }]);
  });

  it('値動きは日足が20本に満たなければ出さない', () => {
    expect(annualVolatility(bars([1, 2, 3]))).toBeNull();
    expect(annualVolatility(bars(Array(30).fill(100)))).toBe(0);
  });
});
