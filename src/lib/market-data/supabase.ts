/**
 * Supabase に取り込んだ株価・ニュースを読む実装。
 * 取り込みは supabase/functions の Edge Functions が定期実行で行う（docs/data-sources.md）。
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Fundamentals, Instrument, Market, Quote } from '../types';
import type { DailyBar, MarketDataProvider, NewsItem, NewsProvider } from './types';

type InstrumentRecord = Pick<Instrument, 'id' | 'market' | 'symbol' | 'name' | 'currency'>;

type DailyBarRecord = {
  date: string;
  open: number | string | null;
  high: number | string | null;
  low: number | string | null;
  close: number | string;
  volume: number | string | null;
};

type LatestQuoteRecord = {
  instrument_id: string;
  date: string;
  close: number | string;
  prev_close: number | string | null;
};

type FundamentalsRecord = {
  instrument_id: string;
  dividend_ttm: number | string | null;
  revenue_growth: number | string | null;
  revenue_growth_basis: Fundamentals['revenueGrowthBasis'];
  equity_ratio: number | string | null;
  roe: number | string | null;
  updated_at: string | null;
};

type NewsRecord = {
  id: string;
  instrument_id: string;
  title: string;
  url: string;
  source: string | null;
  published_at: string;
};

const INSTRUMENT_COLUMNS = 'id, market, symbol, name, currency';

/** numeric 列は文字列で返ることがあるので数値にそろえる */
const num = (v: number | string | null): number | null => (v == null ? null : Number(v));

/** PostgREST の or() フィルタと LIKE で特別な意味を持つ文字を落とす */
function sanitizeQuery(query: string): string {
  return query.replace(/[%_\\,()"'*]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * 終値の時刻（ISO 8601）。日本株 15:30 JST、米国株 16:00 ET。
 * 米国の夏時間は3月第2日曜〜11月第1日曜。
 */
export function closeTimeOf(market: Market, date: string): string {
  if (market === 'JP') return `${date}T15:30:00+09:00`;
  const [y, m, d] = date.split('-').map(Number);
  const nthSunday = (month: number, n: number) => {
    const firstDow = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
    return 1 + ((7 - firstDow) % 7) + (n - 1) * 7;
  };
  const md = m * 100 + d;
  const dst = md >= 300 + nthSunday(3, 2) && md < 1100 + nthSunday(11, 1);
  return `${date}T16:00:00${dst ? '-04:00' : '-05:00'}`;
}

export class SupabaseMarketDataProvider implements MarketDataProvider, NewsProvider {
  constructor(private readonly client: SupabaseClient) {}

  async searchInstruments(query: string, opts: { market?: Market; limit?: number } = {}): Promise<Instrument[]> {
    const q = sanitizeQuery(query);
    if (!q) return [];
    let request = this.client
      .from('instruments')
      .select(INSTRUMENT_COLUMNS)
      .eq('is_active', true)
      // コードは前方一致、名前は部分一致
      .or(`symbol.ilike.${q}*,name.ilike.*${q}*,name_en.ilike.*${q}*`);
    if (opts.market) request = request.eq('market', opts.market);
    const { data, error } = await request.order('symbol').limit(Math.min(opts.limit ?? 20, 100));
    if (error) throw error;

    // コード完全一致 → コード前方一致 → 名前一致 の順に並べる
    const upper = q.toUpperCase();
    const rank = (i: InstrumentRecord) => (i.symbol === upper ? 0 : i.symbol.startsWith(upper) ? 1 : 2);
    return (data as InstrumentRecord[]).sort((a, b) => rank(a) - rank(b));
  }

  async getQuotes(instruments: Instrument[]): Promise<Record<string, Quote>> {
    if (instruments.length === 0) return {};
    const { data, error } = await this.client.rpc('get_latest_quotes', {
      instrument_ids: instruments.map((i) => i.id),
    });
    if (error) throw error;

    const byId = new Map(instruments.map((i) => [i.id, i]));
    const quotes: Record<string, Quote> = {};
    for (const r of (data ?? []) as LatestQuoteRecord[]) {
      const instrument = byId.get(r.instrument_id);
      const price = Number(r.close);
      const prev = num(r.prev_close);
      if (!instrument || !Number.isFinite(price)) continue;
      quotes[r.instrument_id] = {
        price,
        changeRate: prev ? price / prev - 1 : 0,
        asOf: closeTimeOf(instrument.market, r.date),
      };
    }
    return quotes;
  }

  async getDailyBars(instrument: Instrument, opts: { from: string; to?: string }): Promise<DailyBar[]> {
    let request = this.client
      .from('daily_prices')
      .select('date, open, high, low, close, volume')
      .eq('instrument_id', instrument.id)
      .gte('date', opts.from);
    if (opts.to) request = request.lte('date', opts.to);
    const { data, error } = await request.order('date', { ascending: true });
    if (error) throw error;
    return (data as DailyBarRecord[]).map((r) => ({
      date: r.date,
      open: num(r.open),
      high: num(r.high),
      low: num(r.low),
      close: Number(r.close),
      volume: num(r.volume),
    }));
  }

  async getFundamentals(instruments: Instrument[]): Promise<Record<string, Fundamentals>> {
    if (instruments.length === 0) return {};
    const { data, error } = await this.client
      .from('instrument_fundamentals')
      .select('instrument_id, dividend_ttm, revenue_growth, revenue_growth_basis, equity_ratio, roe, updated_at')
      .in(
        'instrument_id',
        instruments.map((i) => i.id),
      );
    if (error) throw error;
    const out: Record<string, Fundamentals> = {};
    for (const r of (data ?? []) as FundamentalsRecord[]) {
      out[r.instrument_id] = {
        dividendTtm: num(r.dividend_ttm),
        revenueGrowth: num(r.revenue_growth),
        revenueGrowthBasis: r.revenue_growth_basis,
        equityRatio: num(r.equity_ratio),
        roe: num(r.roe),
        updatedAt: r.updated_at,
      };
    }
    return out;
  }

  async getNews(instruments: Instrument[], opts: { limit?: number; since?: string } = {}): Promise<NewsItem[]> {
    if (instruments.length === 0) return [];
    let request = this.client
      .from('news_items')
      .select('id, instrument_id, title, url, source, published_at')
      .in(
        'instrument_id',
        instruments.map((i) => i.id),
      );
    if (opts.since) request = request.gte('published_at', opts.since);
    const { data, error } = await request
      .order('published_at', { ascending: false })
      .limit(Math.min(opts.limit ?? 50, 200));
    if (error) throw error;
    return (data as NewsRecord[]).map((r) => ({
      id: r.id,
      instrumentId: r.instrument_id,
      title: r.title,
      url: r.url,
      source: r.source,
      publishedAt: r.published_at,
    }));
  }
}
