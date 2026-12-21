/**
 * ウォッチリストのストア。どの画面からも同じ状態を読み書きする。
 * - いつも端末に保存する（iOS: expo-sqlite の localStorage / Web: localStorage）。オフラインでも見られる
 * - ログイン中は変更を Supabase にも書き、アプリに戻るたびに Supabase から読み直す（iPhone と Web で同じリスト）
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

import { authStorage as storage } from '../storage';
import type { Instrument } from '../types';
import { diffState, fetchRemoteState, findInstruments, isEmptyOps, pushOps, remapInstruments } from './remote';
import { applyPreset, localPresetInstrument, presetKey, type ListPreset, type PresetItem } from './presets';
import { buildDemoState } from './seed';
import { emptyState, parseState, type WatchState } from './state';

export * from './state';
export { ListPresets, type ListPreset, type PresetItem } from './presets';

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

function replaceState(next: WatchState) {
  state = next;
  persist(next);
  listeners.forEach((l) => l());
}

export function getWatchState(): WatchState {
  return load();
}

/**
 * 状態を更新する。update が例外を投げたら状態は変えずにそのまま投げ直す（画面でメッセージを出す）。
 */
export function updateWatchState(update: (s: WatchState) => WatchState): void {
  const prev = load();
  const next = update(prev);
  if (next === prev) return;
  replaceState({ ...next, origin: 'user' });
  if (sync.client) enqueuePush(sync.client, prev, next);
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

/** 全部消す・お試しデータに戻す（設定画面から。お試しデータはログイン中は使えない） */
export function resetWatchState(mode: 'empty' | 'demo'): void {
  if (mode === 'demo') {
    if (sync.client) throw new Error('ログイン中はお試しデータに戻せません');
    replaceState(buildDemoState());
    return;
  }
  updateWatchState(() => emptyState);
}

/**
 * テンプレートからリストを入れる。ログイン中は銘柄マスタから銘柄を探し、見つからない銘柄は飛ばす。
 * 返り値: 足した銘柄の数と、見つからなかった銘柄
 */
export async function addPresetList(preset: ListPreset): Promise<{ added: number; missing: PresetItem[] }> {
  const client = sync.client;
  const resolved = new Map<string, Instrument>();
  if (client) {
    for (const [key, inst] of await findInstruments(client, preset.items)) resolved.set(key, inst);
  } else {
    for (const item of preset.items) resolved.set(presetKey(item), localPresetInstrument(item));
  }
  let result = { added: 0, missing: [] as PresetItem[] };
  updateWatchState((s) => {
    const r = applyPreset(s, preset, resolved);
    result = { added: r.added, missing: r.missing };
    return r.state;
  });
  return result;
}

// ---------------------------------------------------------------------------
// Supabase との同期
// ---------------------------------------------------------------------------

export type SyncStatus =
  | { kind: 'local' }
  | { kind: 'syncing' }
  | { kind: 'synced'; at: string }
  | { kind: 'error'; message: string };

const sync: { client: SupabaseClient | null; status: SyncStatus; queue: Promise<void>; notice: string | null } = {
  client: null,
  status: { kind: 'local' },
  queue: Promise.resolve(),
  notice: null,
};
const syncListeners = new Set<() => void>();

function setStatus(status: SyncStatus) {
  sync.status = status;
  syncListeners.forEach((l) => l());
}

const getStatus = () => sync.status;

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      syncListeners.add(l);
      return () => syncListeners.delete(l);
    },
    getStatus,
    getStatus,
  );
}

/** 同期の初回に、ユーザーに伝えたいこと（取り込めなかった銘柄など）。読んだら消える */
export function takeSyncNotice(): string | null {
  const n = sync.notice;
  sync.notice = null;
  return n;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function enqueuePush(client: SupabaseClient, prev: WatchState, next: WatchState) {
  const ops = diffState(prev, next);
  if (isEmptyOps(ops)) return;
  setStatus({ kind: 'syncing' });
  sync.queue = sync.queue
    .then(() => pushOps(client, ops))
    .then(() => {
      if (sync.client === client) setStatus({ kind: 'synced', at: new Date().toISOString() });
    })
    .catch(async (e: unknown) => {
      setStatus({ kind: 'error', message: errorMessage(e) });
      // 書き込みに失敗したら、Supabase にある内容に戻す
      await refreshFromRemote().catch(() => undefined);
    });
}

function hasData(s: WatchState): boolean {
  return s.watchlists.length > 0 || Object.keys(s.watches).length > 0;
}

/**
 * ログインしたら呼ぶ。Supabase が空で、端末に自分で作ったデータがあれば引き継ぐ。
 * それ以外は Supabase の内容で置き換える。
 */
export async function startSync(client: SupabaseClient): Promise<void> {
  sync.client = client;
  setStatus({ kind: 'syncing' });
  try {
    const remote = await fetchRemoteState(client);
    const local = load();
    if (!hasData(remote) && local.origin === 'user' && hasData(local)) {
      const { state: mapped, dropped } = await remapInstruments(client, local);
      await pushOps(client, diffState(emptyState, mapped));
      if (dropped.length) sync.notice = `銘柄マスタに見つからなかったため、${dropped.join('・')}は引き継げませんでした。`;
      replaceState({ ...mapped, origin: 'user' });
    } else {
      replaceState(remote);
    }
    if (sync.client === client) setStatus({ kind: 'synced', at: new Date().toISOString() });
  } catch (e) {
    setStatus({ kind: 'error', message: errorMessage(e) });
  }
}

/** アプリに戻ったときなどに Supabase から読み直す（書き込み待ちが終わってから） */
export async function refreshFromRemote(): Promise<void> {
  const client = sync.client;
  if (!client) return;
  await sync.queue.catch(() => undefined);
  const remote = await fetchRemoteState(client);
  if (sync.client !== client) return;
  replaceState(remote);
  setStatus({ kind: 'synced', at: new Date().toISOString() });
}

/** ログアウトしたら呼ぶ。前のユーザーのリストが残らないよう、お試しデータに戻す */
export function stopSync(): void {
  if (!sync.client) return;
  sync.client = null;
  replaceState(buildDemoState());
  setStatus({ kind: 'local' });
}
