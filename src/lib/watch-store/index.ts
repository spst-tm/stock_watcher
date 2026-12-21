/**
 * ウォッチリストのストア。どの画面からも同じ状態を読み書きする。
 * 変更は端末に保存する（iOS: expo-sqlite の localStorage / Web: localStorage）。
 */
import { useSyncExternalStore } from 'react';

import { authStorage as storage } from '../storage';
import { buildDemoState } from './seed';
import { emptyState, parseState, type WatchState } from './state';

export * from './state';

const StorageKey = 'stock-watcher/watch-state';

let state: WatchState | null = null;
const listeners = new Set<() => void>();

function load(): WatchState {
  if (state) return state;
  // 静的レンダリング（Node）では保存先がないので、お試しデータで描く
  if (!storage) return (state = buildDemoState());
  const saved = parseState(storage.getItem(StorageKey));
  state = saved ?? buildDemoState();
  if (!saved) persist(state);
  return state;
}

function persist(next: WatchState) {
  try {
    storage?.setItem(StorageKey, JSON.stringify(next));
  } catch (e) {
    console.warn('ウォッチリストを保存できませんでした', e);
  }
}

export function getWatchState(): WatchState {
  return load();
}

/**
 * 状態を更新する。update が例外を投げたら状態は変えずにそのまま投げ直す（画面でメッセージを出す）。
 */
export function updateWatchState(update: (s: WatchState) => WatchState): void {
  const next = update(load());
  if (next === state) return;
  state = next;
  persist(next);
  listeners.forEach((l) => l());
}

/** 更新して、操作が返した値（新しい ID など）を受け取る */
export function updateWatchStateWith<T>(update: (s: WatchState) => [WatchState, T]): T {
  let result!: T;
  updateWatchState((s) => {
    const [next, value] = update(s);
    result = value;
    return next;
  });
  return result;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// 静的レンダリングした HTML（Web）と同じ内容で一度描いてから、端末に保存した内容に切り替える（ハイドレーションのずれを防ぐ）
let serverState: WatchState | null = null;
function getServerSnapshot(): WatchState {
  serverState ??= buildDemoState();
  return serverState;
}

export function useWatchState(): WatchState {
  return useSyncExternalStore(subscribe, load, getServerSnapshot);
}

/** 全部消す（設定画面から） */
export function resetWatchState(mode: 'empty' | 'demo'): void {
  updateWatchState(() => (mode === 'demo' ? buildDemoState() : emptyState));
}
