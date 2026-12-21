import { describe, expect, it } from 'vitest';

import type { Instrument } from '../types';
import { applyPreset, ListPresets, localPresetInstrument, presetKey, type ListPreset } from './presets';
import { addWatch, createList, emptyState, sortedLists, watchesInList } from './state';

let n = 0;
const id = () => `id${++n}`;

const preset: ListPreset = {
  id: 'p',
  name: 'テスト',
  description: '',
  category: 'dividend',
  color: 'yellow',
  items: [
    { market: 'US', symbol: 'NVDA', name: 'NVIDIA' },
    { market: 'JP', symbol: '8058', name: '三菱商事' },
    { market: 'US', symbol: 'ZZZZ', name: 'ない銘柄' },
  ],
};

const resolvedFor = (p: ListPreset, skip: string[] = []) =>
  new Map<string, Instrument>(p.items.filter((i) => !skip.includes(i.symbol)).map((i) => [presetKey(i), localPresetInstrument(i)]));

describe('ListPresets', () => {
  it('6つのリストに約20銘柄ずつ、リスト内で重複なし', () => {
    expect(ListPresets).toHaveLength(6);
    for (const p of ListPresets) {
      expect(p.items.length).toBeGreaterThanOrEqual(18);
      expect(new Set(p.items.map(presetKey)).size).toBe(p.items.length);
    }
    expect(new Set(ListPresets.map((p) => p.name)).size).toBe(ListPresets.length);
  });

  it('日本株は4桁のコード', () => {
    for (const p of ListPresets) for (const i of p.items) if (i.market === 'JP') expect(i.symbol).toMatch(/^\d{4}$/);
  });
});

describe('applyPreset', () => {
  it('リストを作って銘柄を入れ、見つからない銘柄は飛ばす', () => {
    const r = applyPreset(emptyState, preset, resolvedFor(preset, ['ZZZZ']), { newId: id });
    expect(sortedLists(r.state).map((l) => l.name)).toEqual(['テスト']);
    expect(watchesInList(r.state, r.listId).map((w) => w.instrumentId)).toEqual(['US:NVDA', 'JP:8058']);
    expect(r.added).toBe(2);
    expect(r.missing.map((m) => m.symbol)).toEqual(['ZZZZ']);
    expect(r.state.watchlists[0]).toMatchObject({ category: 'dividend', color: 'yellow' });
  });

  it('同じ名前のリストがあればそこに足し、二度入れても重複しない', () => {
    const [s0, listId] = createList(emptyState, 'テスト', id);
    const first = applyPreset(s0, preset, resolvedFor(preset), { newId: id });
    expect(first.listId).toBe(listId);
    const second = applyPreset(first.state, preset, resolvedFor(preset), { newId: id });
    expect(second.added).toBe(0);
    expect(watchesInList(second.state, listId)).toHaveLength(3);
    expect(second.state.watchlists).toHaveLength(1);
  });

  it('ほかのリストにある銘柄は押し目設定ごと共有する', () => {
    const [s0, other] = createList(emptyState, '別', id);
    const nvda = localPresetInstrument(preset.items[0]);
    const [s1, watchId] = addWatch(s0, nvda, [other], { newId: id });
    const r = applyPreset(s1, preset, resolvedFor(preset), { newId: id });
    expect(Object.keys(r.state.watches)).toHaveLength(3);
    expect(watchesInList(r.state, r.listId)[0].id).toBe(watchId);
  });
});
