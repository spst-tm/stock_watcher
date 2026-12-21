/**
 * 指標の手動更新（Edge Function refresh-fundamentals）。
 * サーバーが本人のウォッチだけを取り直し、同じ人の連打は 2 分断る。アプリ側でも押せない時間を出す。
 */
import { useCallback, useEffect, useState } from 'react';

import { functionError } from './function-error';
import { isMockProvider, reloadMarketData } from './market-data';
import { supabase } from './supabase';

/** アプリ側で次に押せるまでの秒数（サーバーの COOLDOWN_SECONDS と同じ） */
export const RefreshCooldownSeconds = 120;

export type RefreshResult = { updated: number; failed: string[]; remaining: number };

let lastPressedAt = 0;

export async function refreshFundamentals(): Promise<RefreshResult> {
  if (!supabase) throw new Error('Supabase の接続設定がありません');
  lastPressedAt = Date.now();
  const { data, error } = await supabase.functions.invoke<RefreshResult>('refresh-fundamentals', { body: {} });
  if (error) throw await functionError(error);
  reloadMarketData();
  return data ?? { updated: 0, failed: [], remaining: 0 };
}

/** 「指標を更新」ボタン用: 実行中・あと何秒で押せるか・結果の一言 */
export function useFundamentalsRefresh() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const wait = Math.max(0, Math.ceil(RefreshCooldownSeconds - (now - lastPressedAt) / 1000));

  useEffect(() => {
    if (wait === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait]);

  const run = useCallback(async () => {
    if (busy) return;
    if (isMockProvider()) {
      setMessage('ログインすると指標を更新できます');
      return;
    }
    setBusy(true);
    setMessage('指標を取り込んでいます…');
    try {
      const r = await refreshFundamentals();
      const parts = [r.updated > 0 ? `${r.updated}銘柄の指標を更新しました` : '指標は最新です'];
      if (r.remaining > 0) parts.push(`残り${r.remaining}銘柄は少し待ってもう一度押してください`);
      if (r.failed.length > 0) parts.push(`${r.failed.length}銘柄は取れませんでした`);
      setMessage(parts.join('。'));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setNow(Date.now());
    }
  }, [busy]);

  return { busy, wait, message, run };
}
