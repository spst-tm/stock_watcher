/**
 * 銘柄の指標（配当・売上成長・財務）を Yahoo Finance から作る。
 *
 * - 配当: チャート API（events=div）の直近1年の配当を合計する。分割調整済みの1株あたりの額
 * - 売上: fundamentals-timeseries の quarterlyOperatingRevenue（直近の四半期と前年同期の比）。
 *   取れなければ annualOperatingRevenue（前年比）
 * - 財務: annualStockholdersEquity / annualTotalAssets / annualNetIncome の最新の年度
 *
 * どちらもキー不要の非公式 API（yahoo.ts と同じ注意）。ETF など決算の無い銘柄は売上・財務が null になる。
 * 配当利回りは株価で変わるので、ここでは持たずにアプリが現在値で割る。
 */
import { type FetchLike, fetchWithRetry } from './http.ts';
import { YAHOO_CHART_URL } from './yahoo.ts';

export const YAHOO_TIMESERIES_URL = 'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries';

export const TIMESERIES_TYPES = [
  'quarterlyOperatingRevenue',
  'annualOperatingRevenue',
  'annualStockholdersEquity',
  'annualTotalAssets',
  'annualNetIncome',
] as const;

type SeriesType = typeof TIMESERIES_TYPES[number];
type SeriesPoint = { asOfDate: string; reportedValue?: { raw?: number } } | null;

export type TimeseriesResponse = {
  timeseries?: {
    result?: ({ meta: { type: string[] } } & Partial<Record<SeriesType, SeriesPoint[]>>)[];
  };
};

export type DividendEvents = Record<string, { amount: number; date: number }>;

/** instrument_fundamentals の1行（instrument_id と更新時刻を除く） */
export type FundamentalsRow = {
  /** 直近1年の1株配当の合計（銘柄の通貨）。配当が無ければ 0、取れなければ null */
  dividend_ttm: number | null;
  /** 売上成長率（0.25 = +25%） */
  revenue_growth: number | null;
  /** 売上成長率の比べ方（quarter: 直近四半期の前年同期比 / year: 前年比） */
  revenue_growth_basis: 'quarter' | 'year' | null;
  /** 売上成長率の対象期間の末日（YYYY-MM-DD） */
  revenue_as_of: string | null;
  /** 自己資本比率（0.4 = 40%） */
  equity_ratio: number | null;
  /** ROE（純利益 ÷ 自己資本） */
  roe: number | null;
  /** 財務の年度末（YYYY-MM-DD） */
  financials_as_of: string | null;
};

const round = (v: number, digits = 4) => Math.round(v * 10 ** digits) / 10 ** digits;

/** 直近1年（asOf からさかのぼる365日）の配当を合計する */
export function sumTrailingDividends(events: DividendEvents | undefined, asOf: Date): number {
  const from = asOf.getTime() / 1000 - 365 * 24 * 3600;
  let total = 0;
  for (const e of Object.values(events ?? {})) {
    if (e.date > from && e.date <= asOf.getTime() / 1000 && Number.isFinite(e.amount)) total += e.amount;
  }
  return round(total);
}

function series(res: TimeseriesResponse, type: SeriesType): { date: string; value: number }[] {
  const entry = res.timeseries?.result?.find((r) => r.meta.type.includes(type));
  return (entry?.[type] ?? [])
    .filter((p): p is NonNullable<SeriesPoint> => p != null && typeof p.reportedValue?.raw === 'number')
    .map((p) => ({ date: p.asOfDate, value: p.reportedValue!.raw! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** YYYY-MM-DD の日数差 */
const daysBetween = (a: string, b: string) => Math.abs(Date.parse(b) - Date.parse(a)) / 86_400_000;

/** 売上成長率: 直近四半期と約1年前の四半期を比べる。無ければ年度の前年比 */
export function revenueGrowth(
  res: TimeseriesResponse,
): Pick<FundamentalsRow, 'revenue_growth' | 'revenue_growth_basis' | 'revenue_as_of'> {
  const q = series(res, 'quarterlyOperatingRevenue');
  const latest = q.at(-1);
  if (latest) {
    const yearAgo = q.find((p) => Math.abs(daysBetween(p.date, latest.date) - 365) <= 20);
    if (yearAgo && yearAgo.value > 0) {
      return {
        revenue_growth: round(latest.value / yearAgo.value - 1),
        revenue_growth_basis: 'quarter',
        revenue_as_of: latest.date,
      };
    }
  }
  const a = series(res, 'annualOperatingRevenue');
  const [prev, last] = a.slice(-2);
  if (prev && last && prev.value > 0) {
    return {
      revenue_growth: round(last.value / prev.value - 1),
      revenue_growth_basis: 'year',
      revenue_as_of: last.date,
    };
  }
  return { revenue_growth: null, revenue_growth_basis: null, revenue_as_of: null };
}

/** 自己資本比率と ROE（同じ年度どうしで割る） */
export function financials(
  res: TimeseriesResponse,
): Pick<FundamentalsRow, 'equity_ratio' | 'roe' | 'financials_as_of'> {
  const equity = series(res, 'annualStockholdersEquity').at(-1);
  if (!equity || equity.value <= 0) return { equity_ratio: null, roe: null, financials_as_of: null };
  const assets = series(res, 'annualTotalAssets').find((p) => p.date === equity.date);
  const income = series(res, 'annualNetIncome').find((p) => p.date === equity.date);
  return {
    equity_ratio: assets && assets.value > 0 ? round(equity.value / assets.value) : null,
    roe: income ? round(income.value / equity.value) : null,
    financials_as_of: equity.date,
  };
}

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; stock-watcher/1.0)', Accept: 'application/json' };

/** 1銘柄の指標を取る（Yahoo へ2回） */
export async function fetchFundamentals(
  ticker: string,
  opts: { fetch?: FetchLike; wait?: () => Promise<void>; now?: Date } = {},
): Promise<FundamentalsRow> {
  const wait = opts.wait ?? (() => Promise.resolve());
  const now = opts.now ?? new Date();

  await wait();
  const chartQuery = new URLSearchParams({ range: '1y', interval: '1mo', events: 'div' });
  const chartRes = await fetchWithRetry(`${YAHOO_CHART_URL}/${encodeURIComponent(ticker)}?${chartQuery}`, {
    headers: HEADERS,
  }, {
    fetch: opts.fetch,
    baseDelayMs: 3000,
  });
  const chart = await chartRes.json() as { chart?: { result?: { events?: { dividends?: DividendEvents } }[] | null } };
  const result = chart.chart?.result?.[0];
  const dividend_ttm = result ? sumTrailingDividends(result.events?.dividends, now) : null;

  await wait();
  const period2 = Math.floor(now.getTime() / 1000);
  const period1 = period2 - 3 * 365 * 24 * 3600;
  const tsQuery = new URLSearchParams({
    type: TIMESERIES_TYPES.join(','),
    period1: String(period1),
    period2: String(period2),
  });
  const tsRes = await fetchWithRetry(`${YAHOO_TIMESERIES_URL}/${encodeURIComponent(ticker)}?${tsQuery}`, {
    headers: HEADERS,
  }, {
    fetch: opts.fetch,
    baseDelayMs: 3000,
  });
  const ts = await tsRes.json() as TimeseriesResponse;

  return { dividend_ttm, ...revenueGrowth(ts), ...financials(ts) };
}
