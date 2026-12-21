import { describe, expect, it } from 'vitest';

import type { Instrument } from '../types';
import {
  addDipLevel,
  addWatch,
  createList,
  deleteList,
  dipLevelsOfWatch,
  emptyState,
  listIdsOfWatch,
  moveEntry,
  moveList,
  parseState,
  removeDipLevel,
  removeWatch,
  renameList,
  setWatchLists,
  sortedLists,
  unlistedWatches,
  updateDipLevel,
  updateWatch,
  watchesInList,
} from './state';

let n = 0;
const id = () => `id${++n}`;
const toyota: Instrument = { id: 'JP:7203', market: 'JP', symbol: '7203', name: 'トヨタ自動車', currency: 'JPY' };
const apple: Instrument = { id: 'US:AAPL', market: 'US', symbol: 'AAPL', name: 'Apple', currency: 'USD' };

function twoLists() {
  let s = emptyState;
  let a: string, b: string;
  [s, a] = createList(s, '長期', id);
  [s, b] = createList(s, '  短期  ', id);
  return { s, a, b };
}

describe('リスト', () => {
  it('作成・名前変更・並べ替え・削除', () => {
    let { s, a, b } = twoLists();
    expect(sortedLists(s).map((l) => l.name)).toEqual(['長期', '短期']);
    s = renameList(s, a, '配当');
    s = moveList(s, b, -1);
    expect(sortedLists(s).map((l) => l.name)).toEqual(['短期', '配当']);
    expect(moveList(s, b, -1)).toBe(s);
    s = deleteList(s, b);
    expect(sortedLists(s).map((l) => [l.name, l.sortOrder])).toEqual([['配当', 0]]);
  });

  it('空の名前は作れない', () => {
    expect(() => createList(emptyState, '   ')).toThrow();
  });
});

describe('ウォッチ', () => {
  it('1銘柄を複数リストに入れられ、同じ銘柄は二重に登録しない', () => {
    let { s, a, b } = twoLists();
    let w1: string, w2: string;
    [s, w1] = addWatch(s, toyota, [a], { newId: id });
    [s, w2] = addWatch(s, toyota, [b], { newId: id });
    expect(w2).toBe(w1);
    expect(Object.keys(s.watches)).toHaveLength(1);
    expect(listIdsOfWatch(s, w1).sort()).toEqual([a, b].sort());
  });

  it('リスト内の並べ替えと、リストから外す', () => {
    let { s, a } = twoLists();
    let t: string, ap: string;
    [s, t] = addWatch(s, toyota, [a], { newId: id });
    [s, ap] = addWatch(s, apple, [a], { newId: id });
    s = moveEntry(s, a, ap, -1);
    expect(watchesInList(s, a).map((w) => w.id)).toEqual([ap, t]);
    s = setWatchLists(s, t, []);
    expect(watchesInList(s, a).map((w) => w.id)).toEqual([ap]);
    expect(unlistedWatches(s).map((w) => w.id)).toEqual([t]);
  });

  it('メモと優先度。空のメモは null', () => {
    let { s, a } = twoLists();
    let w: string;
    [s, w] = addWatch(s, toyota, [a], { newId: id });
    s = updateWatch(s, w, { note: '  ', priority: 'high' });
    expect(s.watches[w]).toMatchObject({ note: null, priority: 'high' });
    expect(() => updateWatch(s, w, { basePrice: 0 })).toThrow();
  });

  it('ウォッチをやめると押し目とリストの登録も消える', () => {
    let { s, a } = twoLists();
    let w: string;
    [s, w] = addWatch(s, toyota, [a], { newId: id });
    [s] = addDipLevel(s, w, { kind: 'price', value: 2700, shares: 100 }, id);
    s = removeWatch(s, w);
    expect(s.watches).toEqual({});
    expect(s.entries).toEqual([]);
    expect(s.dipLevels).toEqual([]);
  });
});

describe('押し目', () => {
  function withWatch() {
    let { s, a } = twoLists();
    let w: string;
    [s, w] = addWatch(s, toyota, [a], { newId: id });
    return { s, w };
  }

  it('段は 1 から順に振られ、消すと振り直す', () => {
    let { s, w } = withWatch();
    let d1: string;
    [s, d1] = addDipLevel(s, w, { kind: 'price', value: 2700, shares: 100 }, id);
    [s] = addDipLevel(s, w, { kind: 'price', value: 2500, shares: 100 }, id);
    [s] = addDipLevel(s, w, { kind: 'drawdown_pct', value: 25, shares: null }, id);
    s = removeDipLevel(s, d1);
    expect(dipLevelsOfWatch(s, w).map((d) => [d.step, d.value])).toEqual([
      [1, 2500],
      [2, 25],
    ]);
  });

  it('入力を検証する', () => {
    const { s, w } = withWatch();
    expect(() => addDipLevel(s, w, { kind: 'price', value: 0, shares: null })).toThrow();
    expect(() => addDipLevel(s, w, { kind: 'drawdown_pct', value: 100, shares: null })).toThrow();
    expect(() => addDipLevel(s, w, { kind: 'price', value: 10, shares: 1.5 })).toThrow();
  });

  it('購入済みにすると取得単価を持ち、戻すと消える。押し目を変えると到達の記録をリセット', () => {
    let { s, w } = withWatch();
    let d: string;
    [s, d] = addDipLevel(s, w, { kind: 'price', value: 2700, shares: 100 }, id);
    s = { ...s, dipLevels: s.dipLevels.map((x) => ({ ...x, reachedAt: '2026-12-01T00:00:00Z' })) };
    s = updateDipLevel(s, d, { status: 'bought', boughtPrice: 2690 });
    expect(s.dipLevels[0]).toMatchObject({ status: 'bought', boughtPrice: 2690, reachedAt: '2026-12-01T00:00:00Z' });
    s = updateDipLevel(s, d, { status: 'pending', value: 2600 });
    expect(s.dipLevels[0]).toMatchObject({ status: 'pending', boughtPrice: null, reachedAt: null, value: 2600 });
  });
});

describe('parseState', () => {
  it('壊れたデータは null', () => {
    expect(parseState('{')).toBeNull();
    expect(parseState('{"version":2}')).toBeNull();
    expect(parseState(JSON.stringify(emptyState))).toEqual(emptyState);
  });
});

describe('押し目の既定の5段', () => {
  it('新しく足した銘柄に 基準から −10・20・30・50・70% の5段を入れ、あとから変えられる', () => {
    const toyota: Instrument = { id: 'JP:7203', market: 'JP', symbol: '7203', name: 'トヨタ', currency: 'JPY' };
    let s = emptyState;
    let w: string;
    [s, w] = addWatch(s, toyota, [], { defaultDips: true });
    const levels = dipLevelsOfWatch(s, w);
    expect(levels.map((d) => [d.step, d.kind, d.value])).toEqual([
      [1, 'drawdown_pct', 10],
      [2, 'drawdown_pct', 20],
      [3, 'drawdown_pct', 30],
      [4, 'drawdown_pct', 50],
      [5, 'drawdown_pct', 70],
    ]);
    // 2回目（すでにウォッチ中）は増やさない
    [s] = addWatch(s, toyota, [], { defaultDips: true });
    expect(dipLevelsOfWatch(s, w)).toHaveLength(5);
    s = updateDipLevel(s, levels[0].id, { kind: 'price', value: 2500 });
    expect(dipLevelsOfWatch(s, w)[0]).toMatchObject({ kind: 'price', value: 2500 });
  });
});
