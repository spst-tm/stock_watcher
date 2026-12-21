/**
 * ログイン（メールに届く 6 桁の確認コード）。iPhone と Web で同じやり方。
 * ログインしたら株価を Supabase 実装に切り替え、ウォッチリストの同期を始める。
 */
import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { getMarketDataProvider, setMarketDataProvider } from './market-data';
import { MockMarketDataProvider } from './market-data/mock';
import { SupabaseMarketDataProvider } from './market-data/supabase';
import { supabase } from './supabase';
import { refreshFromRemote, startSync, stopSync } from './watch-store';

let session: Session | null = null;
let initialized = false;
const listeners = new Set<() => void>();
const mock = new MockMarketDataProvider();

function applySession(next: Session | null) {
  const prevUser = session?.user.id ?? null;
  session = next;
  listeners.forEach((l) => l());
  const user = next?.user.id ?? null;
  if (user === prevUser) return;
  if (next && supabase) {
    setMarketDataProvider(new SupabaseMarketDataProvider(supabase));
    void startSync(supabase);
  } else {
    if (!(getMarketDataProvider() instanceof MockMarketDataProvider)) setMarketDataProvider(mock);
    stopSync();
  }
}

/** アプリ起動時に一度だけ呼ぶ（ルートのレイアウトから） */
export function initAuth(): void {
  if (initialized || !supabase) return;
  initialized = true;
  void supabase.auth.getSession().then(({ data }) => applySession(data.session));
  supabase.auth.onAuthStateChange((_event, next) => applySession(next));
  // アプリに戻ってきたら、ほかの端末での変更を読み直す
  AppState.addEventListener('change', (s) => {
    if (s === 'active' && session) void refreshFromRemote().catch(() => undefined);
  });
}

const getSession = () => session;

export function useSession(): Session | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSession,
    () => null,
  );
}

function client() {
  if (!supabase) throw new Error('Supabase の接続設定がありません（.env.local を確認してください）');
  return supabase;
}

/** 確認コードをメールで送る（初めてのメールアドレスならアカウントを作る） */
export async function sendSignInCode(email: string): Promise<void> {
  const trimmed = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new Error('メールアドレスの形を確認してください');
  const { error } = await client().auth.signInWithOtp({ email: trimmed, options: { shouldCreateUser: true } });
  if (error) throw new Error(error.message);
}

/** メールに届いたコードでログインする */
export async function verifySignInCode(email: string, code: string): Promise<void> {
  const token = code.replace(/\s/g, '');
  if (!/^\d{6,10}$/.test(token)) throw new Error('メールに届いた数字のコードを入力してください');
  const { error } = await client().auth.verifyOtp({ email: email.trim(), token, type: 'email' });
  if (error) throw new Error(error.message.includes('expired') || error.message.includes('invalid') ? 'コードが違うか、期限が切れています' : error.message);
}

export async function signOut(): Promise<void> {
  await client().auth.signOut();
}
