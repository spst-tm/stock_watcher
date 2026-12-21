/**
 * ウォッチリストの状態と操作（純粋関数）。
 * いまは端末内に保存し、Supabase の同期は後で足す。テーブルの形は supabase/migrations と同じにしてある。
 */
import type {
  DipKind,
  DipLevel,
  DipStoredStatus,
  Instrument,
  ListCategory,
  ListColor,
  Watch,
  Watchlist,
  WatchlistEntry,
} from '../types';

export type WatchState = {
  version: 1;
  /** demo: お試しデータのまま手を付けていない / user: ユーザーが作った・触ったデータ */
  origin?: 'demo' | 'user';
  /** ウォッチ中の銘柄の情報（銘柄マスタのコピー） */
  instruments: Record<string, Instrument>;
  watches: Record<string, Watch>;
  watchlists: Watchlist[];
  entries: WatchlistEntry[];
  dipLevels: DipLevel[];
};

export const emptyState: WatchState = {
  version: 1,
  instruments: {},
  watches: {},
  watchlists: [],
  entries: [],
  dipLevels: [],
};

export const MaxDipSteps = 10;

/**
 * 銘柄を足したときに自動で入れる押し目（基準価格 = 52週高値からの下落率）。
 * あとから銘柄ごとに変えられる。supabase/migrations の既定値と同じにしておく。
 */
export const DefaultDipDrawdowns = [10, 20, 30, 50, 70] as const;
export const MaxListNameLength = 50;

export type IdFactory = () => string;

/** UUID v4 形式の ID（Supabase に移すときもそのまま使える） */
export const randomId: IdFactory = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

function normalizeSortOrder<T extends { sortOrder: number }>(items: T[]): T[] {
  return items.map((item, i) => (item.sortOrder === i ? item : { ...item, sortOrder: i }));
}

function move<T>(items: T[], index: number, offset: number): T[] {
  const to = index + offset;
  if (index < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item);
  return next;
}

// ---------------------------------------------------------------------------
// 読み取り
// ---------------------------------------------------------------------------

export function sortedLists(state: WatchState): Watchlist[] {
  return [...state.watchlists].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** リストに入っている watch を並び順で返す */
export function watchesInList(state: WatchState, listId: string): Watch[] {
  return state.entries
    .filter((e) => e.watchlistId === listId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((e) => state.watches[e.watchId])
    .filter((w): w is Watch => w != null);
}

export function listIdsOfWatch(state: WatchState, watchId: string): string[] {
  return state.entries.filter((e) => e.watchId === watchId).map((e) => e.watchlistId);
}

export function dipLevelsOfWatch(state: WatchState, watchId: string): DipLevel[] {
  return state.dipLevels.filter((d) => d.watchId === watchId).sort((a, b) => a.step - b.step);
}

export function findWatchByInstrument(state: WatchState, instrumentId: string): Watch | null {
  return Object.values(state.watches).find((w) => w.instrumentId === instrumentId) ?? null;
}

/** どのリストにも入っていないウォッチ */
export function unlistedWatches(state: WatchState): Watch[] {
  const listed = new Set(state.entries.map((e) => e.watchId));
  return Object.values(state.watches)
    .filter((w) => !listed.has(w.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// ---------------------------------------------------------------------------
// リスト
// ---------------------------------------------------------------------------

function cleanName(name: string): string {
  const trimmed = name.trim().slice(0, MaxListNameLength);
  if (!trimmed) throw new Error('リスト名を入力してください');
  return trimmed;
}

export function createList(
  state: WatchState,
  name: string,
  newId: IdFactory = randomId,
  category: ListCategory | null = null,
): [WatchState, string] {
  const id = newId();
  const list: Watchlist = { id, name: cleanName(name), sortOrder: state.watchlists.length, category };
  return [{ ...state, watchlists: normalizeSortOrder([...sortedLists(state), list]) }, id];
}

export function renameList(state: WatchState, listId: string, name: string): WatchState {
  const clean = cleanName(name);
  return { ...state, watchlists: state.watchlists.map((l) => (l.id === listId ? { ...l, name: clean } : l)) };
}

/** リストのカテゴリを決める（null はなし） */
export function setListCategory(state: WatchState, listId: string, category: ListCategory | null): WatchState {
  return { ...state, watchlists: state.watchlists.map((l) => (l.id === listId ? { ...l, category } : l)) };
}

/** リストの目印の色を決める（null は色なし） */
export function setListColor(state: WatchState, listId: string, color: ListColor | null): WatchState {
  return { ...state, watchlists: state.watchlists.map((l) => (l.id === listId ? { ...l, color } : l)) };
}

/** リストを消す。中の銘柄（押し目の設定）は残す */
export function deleteList(state: WatchState, listId: string): WatchState {
  return {
    ...state,
    watchlists: normalizeSortOrder(sortedLists(state).filter((l) => l.id !== listId)),
    entries: state.entries.filter((e) => e.watchlistId !== listId),
  };
}

export function moveList(state: WatchState, listId: string, offset: number): WatchState {
  const lists = sortedLists(state);
  const moved = move(lists, lists.findIndex((l) => l.id === listId), offset);
  if (moved === lists) return state;
  return { ...state, watchlists: normalizeSortOrder(moved) };
}

// ---------------------------------------------------------------------------
// ウォッチ（銘柄）
// ---------------------------------------------------------------------------

/** 銘柄をウォッチに加え、指定のリストに入れる。すでにウォッチ中なら設定はそのままでリストだけ足す */
export function addWatch(
  state: WatchState,
  instrument: Instrument,
  listIds: string[],
  opts: { newId?: IdFactory; now?: Date; defaultDips?: boolean } = {},
): [WatchState, string] {
  const existing = findWatchByInstrument(state, instrument.id);
  let next: WatchState = { ...state, instruments: { ...state.instruments, [instrument.id]: instrument } };
  let watchId: string;
  if (existing) {
    watchId = existing.id;
  } else {
    watchId = (opts.newId ?? randomId)();
    const watch: Watch = {
      id: watchId,
      instrumentId: instrument.id,
      note: null,
      priority: 'medium',
      basePrice: null,
      baseRef: 'high_1y',
      createdAt: (opts.now ?? new Date()).toISOString(),
    };
    next = { ...next, watches: { ...next.watches, [watchId]: watch } };
    if (opts.defaultDips) next = addDefaultDips(next, watchId, opts.newId);
  }
  const current = listIdsOfWatch(next, watchId);
  return [setWatchLists(next, watchId, [...new Set([...current, ...listIds])]), watchId];
}

/** 押し目がまだ無いウォッチに、既定の5段（基準から −10% / −20% / −30% / −50% / −70%）を入れる */
export function addDefaultDips(state: WatchState, watchId: string, newId: IdFactory = randomId): WatchState {
  if (dipLevelsOfWatch(state, watchId).length > 0) return state;
  let s = state;
  for (const value of DefaultDipDrawdowns) [s] = addDipLevel(s, watchId, { kind: 'drawdown_pct', value, shares: null }, newId);
  return s;
}

/** ウォッチが入るリストをまとめて決める（1銘柄を複数リストに入れられる） */
export function setWatchLists(state: WatchState, watchId: string, listIds: string[]): WatchState {
  const valid = new Set(state.watchlists.map((l) => l.id));
  const wanted = new Set(listIds.filter((id) => valid.has(id)));
  const kept = state.entries.filter((e) => e.watchId !== watchId || wanted.has(e.watchlistId));
  const have = new Set(kept.filter((e) => e.watchId === watchId).map((e) => e.watchlistId));
  const added: WatchlistEntry[] = [...wanted]
    .filter((id) => !have.has(id))
    .map((watchlistId) => ({
      watchlistId,
      watchId,
      // 新しく入れた銘柄はリストの末尾
      sortOrder: kept.filter((e) => e.watchlistId === watchlistId).length,
    }));
  return { ...state, entries: [...kept, ...added] };
}

export function removeFromList(state: WatchState, listId: string, watchId: string): WatchState {
  const entries = state.entries.filter((e) => !(e.watchlistId === listId && e.watchId === watchId));
  return { ...state, entries: renumberEntries(entries, listId) };
}

function renumberEntries(entries: WatchlistEntry[], listId: string): WatchlistEntry[] {
  const inList = entries.filter((e) => e.watchlistId === listId).sort((a, b) => a.sortOrder - b.sortOrder);
  const order = new Map(inList.map((e, i) => [e.watchId, i]));
  return entries.map((e) => (e.watchlistId === listId ? { ...e, sortOrder: order.get(e.watchId)! } : e));
}

export function moveEntry(state: WatchState, listId: string, watchId: string, offset: number): WatchState {
  const inList = state.entries.filter((e) => e.watchlistId === listId).sort((a, b) => a.sortOrder - b.sortOrder);
  const moved = move(inList, inList.findIndex((e) => e.watchId === watchId), offset);
  if (moved === inList) return state;
  const order = new Map(moved.map((e, i) => [e.watchId, i]));
  return {
    ...state,
    entries: state.entries.map((e) => (e.watchlistId === listId ? { ...e, sortOrder: order.get(e.watchId)! } : e)),
  };
}

export type WatchPatch = Partial<Pick<Watch, 'note' | 'priority' | 'basePrice' | 'baseRef'>>;

export function updateWatch(state: WatchState, watchId: string, patch: WatchPatch): WatchState {
  const watch = state.watches[watchId];
  if (!watch) return state;
  const note = patch.note !== undefined ? patch.note?.trim() || null : watch.note;
  if (patch.basePrice != null && !(patch.basePrice > 0)) throw new Error('基準価格は 0 より大きい値にしてください');
  return { ...state, watches: { ...state.watches, [watchId]: { ...watch, ...patch, note } } };
}

/** ウォッチをやめる（全リストから外し、押し目の設定も消す） */
export function removeWatch(state: WatchState, watchId: string): WatchState {
  const watch = state.watches[watchId];
  if (!watch) return state;
  const { [watchId]: _removed, ...watches } = state.watches;
  const { [watch.instrumentId]: _inst, ...instruments } = state.instruments;
  let entries = state.entries.filter((e) => e.watchId !== watchId);
  for (const listId of new Set(state.entries.filter((e) => e.watchId === watchId).map((e) => e.watchlistId))) {
    entries = renumberEntries(entries, listId);
  }
  return {
    ...state,
    instruments,
    watches,
    entries,
    dipLevels: state.dipLevels.filter((d) => d.watchId !== watchId),
  };
}

// ---------------------------------------------------------------------------
// 段階的な押し目
// ---------------------------------------------------------------------------

export type DipInput = {
  kind: DipKind;
  value: number;
  shares: number | null;
};

function validateDip(input: Partial<DipInput>): void {
  if (input.value !== undefined && !(input.value > 0)) throw new Error('押し目の値は 0 より大きい値にしてください');
  if (input.kind === 'drawdown_pct' && input.value !== undefined && input.value >= 100) {
    throw new Error('下落率は 100% 未満にしてください');
  }
  if (input.shares != null && !(Number.isInteger(input.shares) && input.shares > 0)) {
    throw new Error('株数は 1 以上の整数にしてください');
  }
}

export function addDipLevel(state: WatchState, watchId: string, input: DipInput, newId: IdFactory = randomId): [WatchState, string] {
  if (!state.watches[watchId]) throw new Error('ウォッチが見つかりません');
  validateDip(input);
  const levels = dipLevelsOfWatch(state, watchId);
  if (levels.length >= MaxDipSteps) throw new Error(`押し目は ${MaxDipSteps} 段までです`);
  const id = newId();
  const level: DipLevel = {
    id,
    watchId,
    step: levels.length + 1,
    kind: input.kind,
    value: input.value,
    shares: input.shares,
    status: 'pending',
    boughtPrice: null,
    reachedAt: null,
  };
  return [{ ...state, dipLevels: [...state.dipLevels, level] }, id];
}

export type DipPatch = Partial<DipInput> & { status?: DipStoredStatus; boughtPrice?: number | null };

export function updateDipLevel(state: WatchState, levelId: string, patch: DipPatch): WatchState {
  const level = state.dipLevels.find((d) => d.id === levelId);
  if (!level) return state;
  validateDip({ kind: patch.kind ?? level.kind, value: patch.value ?? level.value, shares: patch.shares });
  if (patch.boughtPrice != null && !(patch.boughtPrice > 0)) throw new Error('取得単価は 0 より大きい値にしてください');
  const priceChanged =
    (patch.kind !== undefined && patch.kind !== level.kind) || (patch.value !== undefined && patch.value !== level.value);
  const next: DipLevel = {
    ...level,
    ...patch,
    // 押し目を変えたら到達の記録はリセットする（新しい押し目でまた知らせる）
    reachedAt: priceChanged ? null : level.reachedAt,
    // 購入済み以外にしたら取得単価は持たない
    boughtPrice: (patch.status ?? level.status) === 'bought' ? (patch.boughtPrice !== undefined ? patch.boughtPrice : level.boughtPrice) : null,
  };
  return { ...state, dipLevels: state.dipLevels.map((d) => (d.id === levelId ? next : d)) };
}

/** 段を消し、残りの段を 1 から振り直す */
export function removeDipLevel(state: WatchState, levelId: string): WatchState {
  const level = state.dipLevels.find((d) => d.id === levelId);
  if (!level) return state;
  const remaining = dipLevelsOfWatch(state, level.watchId).filter((d) => d.id !== levelId);
  const renumbered = new Map(remaining.map((d, i) => [d.id, i + 1]));
  return {
    ...state,
    dipLevels: state.dipLevels
      .filter((d) => d.id !== levelId)
      .map((d) => (renumbered.has(d.id) ? { ...d, step: renumbered.get(d.id)! } : d)),
  };
}

/** 保存データを読み込む。壊れていたら空から始める */
export function parseState(raw: string | null | undefined): WatchState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as WatchState;
    if (data?.version !== 1 || !Array.isArray(data.watchlists)) return null;
    return { ...emptyState, ...data };
  } catch {
    return null;
  }
}
