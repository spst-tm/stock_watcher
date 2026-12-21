import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { recentHigh, referencePrice, resolveDips, nextDip, type ResolvedDip } from '@/lib/dips';
import { getMarketDataProvider, getMarketDataVersion, subscribeMarketData, type DailyBar } from '@/lib/market-data';
import type { Fundamentals, Instrument, Quote, Watch } from '@/lib/types';
import { dipLevelsOfWatch, type WatchState } from '@/lib/watch-store';

export type MarketData = {
  quotes: Record<string, Quote>;
  /** 日足（instrument.id → 日足）。直近1年、3年高値を使う銘柄は直近3年 */
  bars: Record<string, DailyBar[]>;
  /** 指標（instrument.id → 指標）。読めなくても株価の表示は止めない */
  fundamentals: Record<string, Fundamentals>;
  loading: boolean;
  error: string | null;
};

function yearsAgo(years: number): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  // 営業日で 750 日（3年高値）・250 日（1年高値）に届くよう、少し余分にさかのぼる
  d.setUTCDate(d.getUTCDate() - 14);
  return d.toISOString().slice(0, 10);
}

/**
 * 銘柄の現在値と日足を読む。銘柄の組み合わせが変わったら読み直す。
 * longHistory: 3年分の日足を読む銘柄の ID（3年高値を基準にしている銘柄だけ。ほかは1年分）
 */
export function useMarketData(instruments: Instrument[], longHistory: ReadonlySet<string> = new Set()): MarketData {
  // 実装（モック / Supabase）が切り替わったら読み直す
  const version = useSyncExternalStore(subscribeMarketData, getMarketDataVersion, getMarketDataVersion);
  const key = `${version}|${instruments
    .map((i) => (longHistory.has(i.id) ? `${i.id}:3y` : i.id))
    .sort()
    .join(',')}`;
  // 読み込んだ銘柄の組み合わせ（key）も持ち、いまの key と違えば読み込み中とみなす
  const [data, setData] = useState<Omit<MarketData, 'loading'> & { key: string | null }>({
    key: null,
    quotes: {},
    bars: {},
    fundamentals: {},
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    const provider = getMarketDataProvider();
    const oneYear = yearsAgo(1);
    const threeYears = yearsAgo(3);
    Promise.all([
      provider.getQuotes(instruments),
      Promise.all(
        instruments.map((i) =>
          provider.getDailyBars(i, { from: longHistory.has(i.id) ? threeYears : oneYear }).then((b) => [i.id, b] as const),
        ),
      ),
      // 指標のテーブルがまだ無い環境でも一覧は出したいので、失敗は空にする
      provider.getFundamentals(instruments).catch((e: unknown) => {
        console.warn('指標を読めませんでした', e);
        return {} as Record<string, Fundamentals>;
      }),
    ])
      .then(([quotes, barList, fundamentals]) => {
        if (!cancelled) setData({ key, quotes, bars: Object.fromEntries(barList), fundamentals, error: null });
      })
      .catch((e: unknown) => {
        if (!cancelled) setData((d) => ({ ...d, key, error: e instanceof Error ? e.message : String(e) }));
      });
    return () => {
      cancelled = true;
    };
    // instruments は key が同じなら同じ中身
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const { quotes, bars, fundamentals, error } = data;
  return useMemo(
    () => ({ quotes, bars, fundamentals, error, loading: data.key !== key }),
    [quotes, bars, fundamentals, error, data.key, key],
  );
}

/** 1銘柄ぶんの表示用データ */
export type WatchSnapshot = {
  watch: Watch;
  instrument: Instrument;
  quote: Quote | null;
  /** 直近1年の日足（日付の昇順。まだ読めていなければ空） */
  bars: DailyBar[];
  /** 52週高値 */
  high52: number | null;
  /** 下落率の基準に使う価格（ユーザーが決めた価格 → 選んだ基準（既定は1年高値）） */
  basePrice: number | null;
  dips: ResolvedDip[];
  next: ResolvedDip | null;
  /** 指標（まだ取り込んでいなければ null） */
  fundamentals: Fundamentals | null;
};

export function buildSnapshot(state: WatchState, watch: Watch, market: MarketData): WatchSnapshot | null {
  const instrument = state.instruments[watch.instrumentId];
  if (!instrument) return null;
  const quote = market.quotes[instrument.id] ?? null;
  const bars = market.bars[instrument.id];
  const high52 = bars ? recentHigh(bars) : null;
  const basePrice = watch.basePrice ?? (bars ? referencePrice(watch.baseRef ?? 'high_1y', bars) : null);
  const dips = resolveDips(dipLevelsOfWatch(state, watch.id), { basePrice, bars }, quote?.price ?? null);
  return {
    watch,
    instrument,
    quote,
    bars: bars ?? [],
    high52,
    basePrice,
    dips,
    next: nextDip(dips),
    fundamentals: market.fundamentals[instrument.id] ?? null,
  };
}

/** ウォッチ中の全銘柄の表示用データ（watch.id → スナップショット） */
export function useWatchSnapshots(state: WatchState): { snapshots: Record<string, WatchSnapshot>; market: MarketData } {
  const instruments = useMemo(
    () => Object.values(state.watches).map((w) => state.instruments[w.instrumentId]).filter((i): i is Instrument => i != null),
    [state.watches, state.instruments],
  );
  const longHistory = useMemo(() => longHistoryIds(Object.values(state.watches)), [state.watches]);
  const market = useMarketData(instruments, longHistory);
  const snapshots = useMemo(() => {
    const out: Record<string, WatchSnapshot> = {};
    for (const watch of Object.values(state.watches)) {
      const snap = buildSnapshot(state, watch, market);
      if (snap) out[watch.id] = snap;
    }
    return out;
  }, [state, market]);
  return { snapshots, market };
}

/** 3年分の日足が要る銘柄（3年高値を基準にしているウォッチの銘柄） */
export function longHistoryIds(watches: Watch[]): Set<string> {
  return new Set(watches.filter((w) => w.basePrice == null && w.baseRef === 'high_3y').map((w) => w.instrumentId));
}
