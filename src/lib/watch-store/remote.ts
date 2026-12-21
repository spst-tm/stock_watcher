/**
 * ウォッチリストを Supabase に保存・同期する（watchlists / watches / watchlist_entries / dip_levels）。
 * 差分の計算（diffState）は純粋関数、読み書きは Supabase クライアント経由。
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { DipLevel, Instrument, Market, Watch, Watchlist, WatchlistEntry } from '../types';
import { emptyState, type WatchState } from './state';

// ---------------------------------------------------------------------------
// 行の形（DB の列名）
// ---------------------------------------------------------------------------

type WatchlistRow = { id: string; name: string; sort_order: number; category: Watchlist['category']; color: Watchlist['color'] };
type WatchRow = {
  id: string;
  instrument_id: string;
  note: string | null;
  priority: Watch['priority'];
  base_price: number | string | null;
  base_ref: NonNullable<Watch['baseRef']>;
  created_at: string;
};
type EntryRow = { watchlist_id: string; watch_id: string; sort_order: number };
type DipRow = {
  id: string;
  watch_id: string;
  step: number;
  kind: DipLevel['kind'];
  value: number | string;
  shares: number | null;
  status: DipLevel['status'];
  bought_price: number | string | null;
  reached_at: string | null;
};
type InstrumentRow = Pick<Instrument, 'id' | 'market' | 'symbol' | 'name' | 'currency'>;

const num = (v: number | string | null): number | null => (v == null ? null : Number(v));

const toListRow = (l: Watchlist): WatchlistRow => ({ id: l.id, name: l.name, sort_order: l.sortOrder, category: l.category ?? null, color: l.color ?? null });
const toWatchRow = (w: Watch): WatchRow => ({
  id: w.id,
  instrument_id: w.instrumentId,
  note: w.note,
  priority: w.priority,
  base_price: w.basePrice,
  base_ref: w.baseRef ?? 'high_1y',
  created_at: w.createdAt,
});
const toEntryRow = (e: WatchlistEntry): EntryRow => ({ watchlist_id: e.watchlistId, watch_id: e.watchId, sort_order: e.sortOrder });
const toDipRow = (d: DipLevel): DipRow => ({
  id: d.id,
  watch_id: d.watchId,
  step: d.step,
  kind: d.kind,
  value: d.value,
  shares: d.shares,
  status: d.status,
  bought_price: d.boughtPrice,
  reached_at: d.reachedAt,
});

// ---------------------------------------------------------------------------
// 差分
// ---------------------------------------------------------------------------

export type SyncOps = {
  deleteEntries: { watchlistId: string; watchId: string }[];
  deleteDips: string[];
  deleteWatches: string[];
  deleteLists: string[];
  upsertLists: WatchlistRow[];
  upsertWatches: WatchRow[];
  upsertEntries: EntryRow[];
  upsertDips: DipRow[];
};

const entryKey = (e: { watchlistId: string; watchId: string }) => `${e.watchlistId}/${e.watchId}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function changed<T, R>(prev: Map<string, T>, next: Map<string, T>, toRow: (t: T) => R): { upserts: R[]; deletes: string[] } {
  const upserts: R[] = [];
  for (const [key, item] of next) {
    const before = prev.get(key);
    if (!before || !same(toRow(before), toRow(item))) upserts.push(toRow(item));
  }
  const deletes = [...prev.keys()].filter((k) => !next.has(k));
  return { upserts, deletes };
}

/** 2つの状態の差を、DB への書き込みに直す */
export function diffState(prev: WatchState, next: WatchState): SyncOps {
  const lists = changed(new Map(prev.watchlists.map((l) => [l.id, l])), new Map(next.watchlists.map((l) => [l.id, l])), toListRow);
  const watches = changed(new Map(Object.entries(prev.watches)), new Map(Object.entries(next.watches)), toWatchRow);
  const entries = changed(new Map(prev.entries.map((e) => [entryKey(e), e])), new Map(next.entries.map((e) => [entryKey(e), e])), toEntryRow);
  const dips = changed(new Map(prev.dipLevels.map((d) => [d.id, d])), new Map(next.dipLevels.map((d) => [d.id, d])), toDipRow);
  return {
    deleteEntries: entries.deletes.map((k) => {
      const [watchlistId, watchId] = k.split('/');
      return { watchlistId, watchId };
    }),
    deleteDips: dips.deletes,
    deleteWatches: watches.deletes,
    deleteLists: lists.deletes,
    upsertLists: lists.upserts,
    upsertWatches: watches.upserts,
    upsertEntries: entries.upserts,
    // 段の番号は (watch_id, step) で一意なので、小さい段から書く
    upsertDips: dips.upserts.sort((a, b) => a.step - b.step),
  };
}

export function isEmptyOps(ops: SyncOps): boolean {
  return Object.values(ops).every((v) => v.length === 0);
}

// ---------------------------------------------------------------------------
// Supabase との読み書き
// ---------------------------------------------------------------------------

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** 差分を書き込む。子 → 親の順に消し、親 → 子の順に書く */
export async function pushOps(client: SupabaseClient, ops: SyncOps): Promise<void> {
  for (const e of ops.deleteEntries) {
    check(await client.from('watchlist_entries').delete().eq('watchlist_id', e.watchlistId).eq('watch_id', e.watchId));
  }
  if (ops.deleteDips.length) check(await client.from('dip_levels').delete().in('id', ops.deleteDips));
  if (ops.deleteWatches.length) check(await client.from('watches').delete().in('id', ops.deleteWatches));
  if (ops.deleteLists.length) check(await client.from('watchlists').delete().in('id', ops.deleteLists));
  if (ops.upsertLists.length) check(await client.from('watchlists').upsert(ops.upsertLists));
  if (ops.upsertWatches.length) check(await client.from('watches').upsert(ops.upsertWatches));
  if (ops.upsertEntries.length) check(await client.from('watchlist_entries').upsert(ops.upsertEntries));
  // 段の番号の入れ替えで (watch_id, step) がぶつからないよう 1 行ずつ
  for (const d of ops.upsertDips) check(await client.from('dip_levels').upsert(d));
}

/** 自分のウォッチリストを全部読む */
export async function fetchRemoteState(client: SupabaseClient): Promise<WatchState> {
  const [lists, watches, entries, dips] = await Promise.all([
    client.from('watchlists').select('id, name, sort_order, category, color').order('sort_order'),
    client.from('watches').select('id, instrument_id, note, priority, base_price, base_ref, created_at, instrument:instruments(id, market, symbol, name, currency)'),
    client.from('watchlist_entries').select('watchlist_id, watch_id, sort_order'),
    client.from('dip_levels').select('id, watch_id, step, kind, value, shares, status, bought_price, reached_at'),
  ]);
  const instruments: Record<string, Instrument> = {};
  const watchMap: Record<string, Watch> = {};
  for (const r of check(watches) as unknown as (WatchRow & { instrument: InstrumentRow | null })[]) {
    if (r.instrument) instruments[r.instrument.id] = r.instrument;
    watchMap[r.id] = {
      id: r.id,
      instrumentId: r.instrument_id,
      note: r.note,
      priority: r.priority,
      basePrice: num(r.base_price),
      baseRef: r.base_ref ?? 'high_1y',
      createdAt: r.created_at,
    };
  }
  return {
    ...emptyState,
    origin: 'user',
    instruments,
    watches: watchMap,
    watchlists: (check(lists) as WatchlistRow[]).map((l) => ({ id: l.id, name: l.name, sortOrder: l.sort_order, category: l.category ?? null, color: l.color ?? null })),
    entries: (check(entries) as EntryRow[]).map((e) => ({ watchlistId: e.watchlist_id, watchId: e.watch_id, sortOrder: e.sort_order })),
    dipLevels: (check(dips) as DipRow[]).map((d) => ({
      id: d.id,
      watchId: d.watch_id,
      step: d.step,
      kind: d.kind,
      value: Number(d.value),
      shares: d.shares,
      status: d.status,
      boughtPrice: num(d.bought_price),
      reachedAt: d.reached_at,
    })),
  };
}

/**
 * 端末内のデータの銘柄を、Supabase の銘柄マスタの ID に付け替える（市場とコードで照合）。
 * 見つからない銘柄のウォッチは外す。
 */
/** 市場とコードで銘柄マスタを引く（キーは「市場:コード」） */
export async function findInstruments(client: SupabaseClient, items: { market: Market; symbol: string }[]): Promise<Map<string, InstrumentRow>> {
  const found = new Map<string, InstrumentRow>();
  for (const market of ['JP', 'US'] as const) {
    const symbols = [...new Set(items.filter((i) => i.market === market).map((i) => i.symbol))];
    if (!symbols.length) continue;
    const rows = check(await client.from('instruments').select('id, market, symbol, name, currency').eq('market', market).in('symbol', symbols)) as InstrumentRow[];
    for (const r of rows) found.set(`${r.market}:${r.symbol}`, r);
  }
  return found;
}

export async function remapInstruments(client: SupabaseClient, state: WatchState): Promise<{ state: WatchState; dropped: string[] }> {
  const local = Object.values(state.instruments);
  const found = await findInstruments(client, local);
  const idMap = new Map<string, InstrumentRow>();
  for (const i of local) {
    const r = found.get(`${i.market}:${i.symbol}`);
    if (r) idMap.set(i.id, r);
  }
  const dropped = local.filter((i) => !idMap.has(i.id)).map((i) => i.name);
  const keepWatch = (w: Watch) => idMap.has(w.instrumentId);
  const watches = Object.fromEntries(
    Object.values(state.watches)
      .filter(keepWatch)
      .map((w) => [w.id, { ...w, instrumentId: idMap.get(w.instrumentId)!.id }]),
  );
  const kept = new Set(Object.keys(watches));
  return {
    state: {
      ...state,
      instruments: Object.fromEntries([...idMap.values()].map((r) => [r.id, r])),
      watches,
      entries: state.entries.filter((e) => kept.has(e.watchId)),
      dipLevels: state.dipLevels.filter((d) => kept.has(d.watchId)),
    },
    dropped,
  };
}
