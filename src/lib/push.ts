/**
 * Web 版のプッシュ通知（Web Push）。
 *
 * - iPhone / iPad: iOS 16.4 以降、ホーム画面に追加した Web 版だけが通知を受け取れる（Safari のタブでは不可）
 * - Mac の Safari・Chrome・Android の Chrome などはブラウザのままで受け取れる
 * - ネイティブの iOS アプリ（Expo）の通知は別の仕組み（APNs）。ここでは扱わない
 *
 * 流れ: Service Worker（public/sw.js）を登録 → 通知の許可 → VAPID 公開鍵（push 関数）で購読
 * → 購読を push_subscriptions に保存。送信は supabase/functions/evaluate-alerts が引け後に行う。
 */
import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export type PushState =
  /** このブラウザでは使えない（ネイティブアプリ、古いブラウザ） */
  | { kind: 'unsupported' }
  /** iPhone / iPad の Safari のタブで開いている。ホーム画面に追加すると使える */
  | { kind: 'needs-install' }
  /** 通知が拒否されている（OS かブラウザの設定で許可し直す） */
  | { kind: 'denied' }
  | { kind: 'off' }
  | { kind: 'on' };

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

function baseUrl(): string {
  return (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS の Safari は Mac と名乗るので、タッチの有無で見分ける
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function hasPushApi(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** 設定画面に出す端末の目安 */
function deviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'ブラウザ';
  const os = /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${os} の ${browser}` : browser;
}

let registration: Promise<ServiceWorkerRegistration> | null = null;

/** Service Worker を登録する（Web 版の起動時に一度）。通知を押したときに画面を開くのもこれ */
export function registerServiceWorker(): Promise<ServiceWorkerRegistration> | null {
  if (!isWeb || !('serviceWorker' in navigator)) return null;
  registration ??= navigator.serviceWorker.register(`${baseUrl()}/sw.js`, { scope: `${baseUrl()}/` });
  registration.catch((e: unknown) => {
    console.warn('Service Worker を登録できませんでした', e);
    registration = null;
  });
  return registration;
}

export async function getPushState(): Promise<PushState> {
  if (!isWeb) return { kind: 'unsupported' };
  if (!hasPushApi()) return isIos() && !isStandalone() ? { kind: 'needs-install' } : { kind: 'unsupported' };
  if (isIos() && !isStandalone()) return { kind: 'needs-install' };
  if (Notification.permission === 'denied') return { kind: 'denied' };
  const reg = await registerServiceWorker();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return sub && Notification.permission === 'granted' ? { kind: 'on' } : { kind: 'off' };
}

function client() {
  if (!supabase) throw new Error('Supabase の接続設定がありません');
  return supabase;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function functionError(error: unknown): Promise<Error> {
  // supabase-js の FunctionsHttpError は本文（{ error }）を context に持つ
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    const body = (await context.json().catch(() => null)) as { error?: string } | null;
    if (body?.error) return new Error(body.error);
  }
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * 通知をオンにする。ボタンを押した処理の中で最初に呼ぶ（iPhone は押した直後でないと許可を聞けない）。
 * ログイン中であること。
 */
export async function enablePush(): Promise<void> {
  if (!isWeb || !hasPushApi()) throw new Error('このブラウザでは通知を使えません');
  // 許可は await を挟まずに聞く
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('通知が許可されませんでした。設定アプリの「通知」から許可できます。');

  const db = client();
  const { data: auth } = await db.auth.getSession();
  if (!auth.session) throw new Error('先にログインしてください');

  const reg = await registerServiceWorker();
  if (!reg) throw new Error('通知の準備ができませんでした');
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { data, error } = await db.functions.invoke<{ publicKey: string }>('push', { method: 'GET' });
    if (error || !data?.publicKey) throw await functionError(error ?? new Error('通知の鍵を取得できませんでした'));
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(data.publicKey) });
  }

  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('通知の登録に失敗しました');
  const { error } = await db.from('push_subscriptions').upsert(
    {
      user_id: auth.session.user.id,
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      device_label: deviceLabel(),
      failure_count: 0,
    },
    { onConflict: 'endpoint' },
  );
  if (error) throw new Error(error.message);
}

/** この端末の通知をオフにする（ログアウトの前にも呼ぶ） */
export async function disablePush(): Promise<void> {
  if (!isWeb || !hasPushApi()) return;
  const reg = await registerServiceWorker();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) return;
  if (supabase) await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

/** 登録済みの端末すべてにテスト通知を送る */
export async function sendTestPush(): Promise<number> {
  const { data, error } = await client().functions.invoke<{ sent: number }>('push', { body: { action: 'test' } });
  if (error) throw await functionError(error);
  return data?.sent ?? 0;
}

/** 設定画面用: いまの状態と、状態を読み直す関数 */
export function usePushState(): [PushState | null, () => void] {
  const [state, setState] = useState<PushState | null>(null);
  const refresh = useCallback(() => {
    void getPushState()
      .then(setState)
      .catch(() => setState({ kind: 'unsupported' }));
  }, []);
  useEffect(refresh, [refresh]);
  return [state, refresh];
}
