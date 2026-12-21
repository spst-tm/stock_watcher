/**
 * ウォッチ一覧の並び替え（React に依存しない）。
 *   default: リストの並び順
 *   dip:     押し目が近い順（到達している銘柄が先。押し目や株価が無い銘柄は最後）
 *   drop:    その日の下落が大きい順（前日比の小さい順。株価が無い銘柄は最後）
 */
export type WatchSort = 'default' | 'dip' | 'drop';

export const WatchSortLabel: Record<WatchSort, string> = {
  default: 'リストの順',
  dip: '押し目が近い順',
  drop: '下落が大きい順',
};

export const WatchSorts: WatchSort[] = ['default', 'dip', 'drop'];

export type SortableWatch = {
  /** 現在値 */
  price: number | null;
  /** 次の押し目の価格 */
  nextTarget: number | null;
  /** 前日比（0.012 = +1.2%） */
  changeRate: number | null;
};

/** 次の押し目までの距離（0.05 = あと 5%、0 以下は到達）。出せなければ null */
export function dipDistance(w: SortableWatch): number | null {
  if (w.price == null || w.nextTarget == null || !(w.nextTarget > 0)) return null;
  return w.price / w.nextTarget - 1;
}

/** 並べ替えた新しい配列を返す（同じ値の銘柄は元の順を保つ） */
export function sortWatches<T>(items: T[], sort: WatchSort, get: (item: T) => SortableWatch): T[] {
  if (sort === 'default') return items;
  const key = (item: T): number | null => (sort === 'dip' ? dipDistance(get(item)) : get(item).changeRate);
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

/** 到達した押し目のまとまり（Depth Level ごと） */
export type DepthGroup<T> = { step: number; items: T[] };

/**
 * 到達している銘柄を、到達したいちばん深い段（Depth Level）ごとにまとめる。深い段が先。
 * reachedSteps: その銘柄で「到達」している段の番号（購入済み・スキップは含めない）
 */
export function groupByReachedDepth<T>(items: T[], reachedSteps: (item: T) => number[]): DepthGroup<T>[] {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const steps = reachedSteps(item);
    if (steps.length === 0) continue;
    const deepest = Math.max(...steps);
    groups.set(deepest, [...(groups.get(deepest) ?? []), item]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([step, list]) => ({ step, items: list }));
}
