/**
 * ログイン（パスワードなし）。メールに届くリンクを開くとログインする。
 * - Web: リンクで Web 版に戻り、URL のトークンを supabase-js が読む（detectSessionInUrl）
 * - iPhone: リンクでアプリ（Expo Go では exp://…/--/auth-callback）に戻り、ここでトークンを読む
 * メールにコード（{{ .Token }}）を載せられる設定なら、コード入力でもログインできる。
 * ログインしたら株価を Supabase 実装に切り替え、ウォッチリストの同期を始める。
 */
import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { AppState, Platform } from 'react-native';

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
  // iPhone: メールのリンクでアプリが開いたら、URL のトークンでログインする
  if (Platform.OS !== 'web') {
    const handle = (url: string | null) => {
      if (url) handleAuthRedirect(url).catch((e: unknown) => console.warn('ログインのリンクを読めませんでした', e));
    };
    void Linking.getInitialURL().then(handle);
    Linking.addEventListener('url', ({ url }) => handle(url));
  }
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

/** メールのリンクを開いたあとに戻ってくる URL */
export function authRedirectUrl(): string {
  if (Platform.OS === 'web') {
    const baseUrl = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
    return `${window.location.origin}${baseUrl}/settings`;
  }
  return Linking.createURL('auth-callback');
}

/** リンクの URL（#access_token=… か ?code=…）からログインする。ログインに使ったら true */
export async function handleAuthRedirect(url: string): Promise<boolean> {
  if (!supabase) return false;
  const params = new URLSearchParams([url.split('#')[1] ?? '', url.split('?')[1]?.split('#')[0] ?? ''].join('&'));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const code = params.get('code');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) throw new Error(error.message);
    return true;
  }
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw new Error(error.message);
    return true;
  }
  return false;
}

/** ログイン用のメールを送る（初めてのメールアドレスならアカウントを作る） */
export async function sendSignInCode(email: string): Promise<void> {
  const trimmed = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new Error('メールアドレスの形を確認してください');
  const { error } = await client().auth.signInWithOtp({
    email: trimmed,
    options: { shouldCreateUser: true, emailRedirectTo: authRedirectUrl() },
  });
  if (error) throw new Error(error.message);
}

/** メールに届いたコードでログインする */
export async function verifySignInCode(email: string, code: string): Promise<void> {
  const token = code.replace(/\s/g, '');
  if (!/^\d{6,10}$/.test(token)) throw new Error('メールに届いた数字のコードを入力してください');
  const { error } = await client().auth.verifyOtp({ email: email.trim(), token, type: 'email' });
  if (error) throw new Error(error.message.includes('expired') || error.message.includes('invalid') ? 'コードが違うか、期限が切れています' : error.message);
}

/**
 * ホーム画面に追加したアプリでログインするためのコード（Safari でログインしている本人にだけ出す）。
 * iPhone のホーム画面のアプリは Safari とログイン状態を共有せず、メールのリンクは Safari で開くため。
 */
export async function requestHomeScreenLoginCode(): Promise<{ code: string; expiresInSeconds: number }> {
  const { data, error } = await client().functions.invoke<{ code: string; expiresInSeconds: number }>('login-code', {
    method: 'POST',
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    const body = context && typeof context.json === 'function' ? ((await context.json().catch(() => null)) as { error?: string } | null) : null;
    throw new Error(body?.error ?? 'コードを発行できませんでした');
  }
  if (!data?.code) throw new Error('コードを発行できませんでした');
  return data;
}

export async function signOut(): Promise<void> {
  await client().auth.signOut();
}
