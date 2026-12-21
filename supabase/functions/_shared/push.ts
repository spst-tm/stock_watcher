/**
 * Web Push の送信（RFC 8291 / 8292）。iPhone のホーム画面に追加した Web 版、Mac の Safari、Chrome などに届く。
 *
 * VAPID の鍵は Supabase の Secrets に VAPID_KEYS（JWK の JSON）として置く。作り方は docs/push-notifications.md。
 * 公開鍵はこの鍵から作ってアプリに渡す（push 関数の GET）。
 */
import * as webpush from '@negrel/webpush';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireEnv } from './auth.ts';
import type { PushPayload } from './alerts.ts';

/** VAPID の sub。Apple の Push サービスは mailto: か https: の URL を求める */
const DEFAULT_SUBJECT = 'https://spst-tm.github.io/stock_watcher/';

export type SubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  failure_count: number;
};

/** 3回続けて失敗した購読は消す（410 / 404 はその場で消す） */
const MAX_FAILURES = 3;

let cached: Promise<{ server: webpush.ApplicationServer; publicKey: string }> | null = null;

export function getPushServer(): Promise<{ server: webpush.ApplicationServer; publicKey: string }> {
  cached ??= (async () => {
    const keys = await webpush.importVapidKeys(JSON.parse(requireEnv('VAPID_KEYS')), { extractable: false });
    const server = await webpush.ApplicationServer.new({
      contactInformation: Deno.env.get('VAPID_SUBJECT') || DEFAULT_SUBJECT,
      vapidKeys: keys,
    });
    return { server, publicKey: await webpush.exportApplicationServerKey(keys) };
  })();
  cached.catch(() => (cached = null));
  return cached;
}

export async function getSubscriptions(db: SupabaseClient, userIds: string[]): Promise<SubscriptionRow[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await db
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth, failure_count')
    .in('user_id', userIds);
  if (error) throw error;
  return data as SubscriptionRow[];
}

export type SendResult = { sent: number; failed: number; removed: number };

/** 1つの購読に複数の通知を送る。購読が無くなっていれば行を消す */
export async function sendToSubscriptions(
  db: SupabaseClient,
  subscriptions: SubscriptionRow[],
  payloads: PushPayload[],
): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, removed: 0 };
  if (subscriptions.length === 0 || payloads.length === 0) return result;
  const { server } = await getPushServer();
  const now = new Date().toISOString();

  await Promise.all(subscriptions.map(async (sub) => {
    const subscriber = server.subscribe({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } });
    let ok = 0;
    let gone = false;
    for (const payload of payloads) {
      try {
        await subscriber.pushTextMessage(JSON.stringify(payload), {
          urgency: webpush.Urgency.High,
          // 引け後の通知なので、1日届かなければもう意味がない
          ttl: 24 * 60 * 60,
        });
        ok++;
      } catch (err) {
        const status = err instanceof webpush.PushMessageError ? err.response.status : null;
        console.error(
          `push failed (${status ?? 'error'})`,
          err instanceof webpush.PushMessageError ? err.toString() : err,
        );
        if (status === 404 || status === 410) {
          gone = true;
          break;
        }
      }
    }
    result.sent += ok;
    if (gone || (ok === 0 && sub.failure_count + 1 >= MAX_FAILURES)) {
      await db.from('push_subscriptions').delete().eq('id', sub.id);
      result.removed++;
    } else if (ok === 0) {
      result.failed++;
      await db.from('push_subscriptions').update({ failure_count: sub.failure_count + 1 }).eq('id', sub.id);
    } else {
      await db.from('push_subscriptions').update({ failure_count: 0, last_sent_at: now }).eq('id', sub.id);
    }
  }));
  return result;
}
