/**
 * ウォッチ一覧の並び替え（React に依存しない）。
 *   default: リストの並び順
 *   dip:     押し目が近い順（到達している銘柄が先。押し目や株価が無い銘柄は最後）
 *   drop:    その日の下落が大きい順（前日比の小さい順。株価が無い銘柄は最後）
 *   depth:   いまの Depth Level が深い順（どの段にも届いていない銘柄は最後）
 */
export type WatchSort = 'default' | 'dip' | 'drop' | 'depth';

export const WatchSortLabel: Record<WatchSort, string> = {
  default: 'リストの順',
  dip: '押し目が近い順',
  drop: '下落が大きい順',
  depth: 'Depth が深い順',
};

export const WatchSorts: WatchSort[] = ['default', 'dip', 'drop', 'depth'];

export type SortableWatch = {
  /** 現在値 */
  price: number | null;
  /** 次の押し目の価格 */
  nextTarget: number | null;
  /** 前日比（0.012 = +1.2%） */
  changeRate: number | null;
  /** いまの Depth Level（どの段にも届いていなければ null） */
  depth?: number | null;
};

/** 次の押し目までの距離（0.05 = あと 5%、0 以下は到達）。出せなければ null */
export function dipDistance(w: SortableWatch): number | null {
  if (w.price == null || w.nextTarget == null || !(w.nextTarget > 0)) return null;
  return w.price / w.nextTarget - 1;
}

/** 並べ替えた新しい配列を返す（同じ値の銘柄は元の順を保つ） */
export function sortWatches<T>(items: T[], sort: WatchSort, get: (item: T) => SortableWatch): T[] {
  if (sort === 'default') return items;
  const key = (item: T): number | null => {
    const w = get(item);
    if (sort === 'dip') return dipDistance(w);
    if (sort === 'depth') return w.depth == null ? null : -w.depth;
    return w.changeRate;
  };
  return items
    .map((item, index) => ({ item, index, k: key(item) }))
    .sort((a, b) => {
      if (a.k == null && b.k == null) return a.index - b.index;
      if (a.k == null) return 1;
      if (b.k == null) return -1;
      return a.k - b.k || a.index - b.index;
    })
    .map((x) => x.item);
}

/** Depth Level での絞り込み。all: すべて / reached: どこかの段に届いている / 数字: いまその段にいる */
export type DepthFilter = 'all' | 'reached' | number;

export function filterByDepth<T>(items: T[], filter: DepthFilter, depthOf: (item: T) => number | null): T[] {
  if (filter === 'all') return items;
  if (filter === 'reached') return items.filter((i) => depthOf(i) != null);
  return items.filter((i) => depthOf(i) === filter);
}
