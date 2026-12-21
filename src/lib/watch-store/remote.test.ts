import { describe, expect, it } from 'vitest';

import type { Instrument } from '../types';
import { diffState, isEmptyOps } from './remote';
import { addDipLevel, addWatch, createList, emptyState, removeDipLevel, removeWatch, renameList, setListCategory } from './state';

let n = 0;
const id = () => `id${++n}`;
const toyota: Instrument = { id: 'i-7203', market: 'JP', symbol: '7203', name: 'トヨタ自動車', currency: 'JPY' };

function base() {
  let s = emptyState;
  let list: string, watch: string, d1: string, d2: string;
  [s, list] = createList(s, '長期', id);
  [s, watch] = addWatch(s, toyota, [list], { newId: id, now: new Date('2026-12-21T00:00:00Z') });
  [s, d1] = addDipLevel(s, watch, { kind: 'price', value: 2700, shares: 100 }, id);
  [s, d2] = addDipLevel(s, watch, { kind: 'price', value: 2500, shares: 100 }, id);
  return { s, list, watch, d1, d2 };
}

describe('diffState', () => {
  it('空から作ると、親から順に全部書く', () => {
    const { s, list, watch } = base();
    const ops = diffState(emptyState, s);
    expect(ops.upsertLists).toEqual([{ id: list, name: '長期', sort_order: 0, category: null, color: null }]);
    expect(ops.upsertWatches).toMatchObject([{ id: watch, instrument_id: 'i-7203', priority: 'medium', base_price: null }]);
    expect(ops.upsertEntries).toEqual([{ watchlist_id: list, watch_id: watch, sort_order: 0 }]);
    expect(ops.upsertDips.map((d) => d.step)).toEqual([1, 2]);
    expect(ops.deleteLists).toEqual([]);
  });

  it('変わったものだけを書く', () => {
    const { s, list } = base();
    const ops = diffState(s, renameList(s, list, '配当'));
    expect(ops.upsertLists).toEqual([{ id: list, name: '配当', sort_order: 0, category: null, color: null }]);
    expect(ops.upsertWatches).toEqual([]);
    expect(ops.upsertDips).toEqual([]);
    expect(isEmptyOps(diffState(s, s))).toBe(true);
  });

  it('段を消すと、消した段の削除と残りの段の番号の書き直しになる', () => {
    const { s, d1, d2 } = base();
    const ops = diffState(s, removeDipLevel(s, d1));
    expect(ops.deleteDips).toEqual([d1]);
    expect(ops.upsertDips).toMatchObject([{ id: d2, step: 1 }]);
  });

  it('ウォッチをやめると、登録と押し目とウォッチを消す', () => {
    const { s, list, watch, d1, d2 } = base();
    const ops = diffState(s, removeWatch(s, watch));
    expect(ops.deleteEntries).toEqual([{ watchlistId: list, watchId: watch }]);
    expect(ops.deleteDips.sort()).toEqual([d1, d2].sort());
    expect(ops.deleteWatches).toEqual([watch]);
  });
});

describe('リストのカテゴリ', () => {
  it('カテゴリを変えるとリストだけ書く', () => {
    const { s, list } = base();
    const ops = diffState(s, setListCategory(s, list, 'perks'));
    expect(ops.upsertLists).toEqual([{ id: list, name: '長期', sort_order: 0, category: 'perks', color: null }]);
    expect(ops.upsertWatches).toEqual([]);
  });
});
