/**
 * アプリから呼ぶ通知まわり
 *
 * GET                        → { publicKey }  購読に使う VAPID の公開鍵（誰でも読めてよい値）
 * POST { "action": "test" }  → 本人の登録済みの端末すべてにテスト通知を送る（Authorization: Bearer <ログインのトークン>）
 *
 * 購読の登録・削除はアプリから push_subscriptions に直接書く（RLS で本人だけ）。
 */
import { createServiceClient } from '../_shared/db.ts';
import { getPushServer, getSubscriptions, sendToSubscriptions } from '../_shared/push.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    if (req.method === 'GET') {
      const { publicKey } = await getPushServer();
      return reply({ publicKey });
    }

    // 呼んだ本人を確かめる（config.toml で verify_jwt = false にして、ここでトークンを確かめる）
    const db = createServiceClient();
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return reply({ error: 'ログインしてください' }, 401);

    const body = await req.json().catch(() => ({})) as { action?: string };
    if (body.action !== 'test') return reply({ error: 'unknown action' }, 400);

    const subscriptions = await getSubscriptions(db, [user.id]);
    if (subscriptions.length === 0) return reply({ error: 'この端末の通知がまだオンになっていません' }, 409);
    const result = await sendToSubscriptions(db, subscriptions, [{
      title: 'テスト通知',
      body: '押し目に到達・接近したときや急落したときは、このように知らせます。',
      path: 'alerts',
      tag: 'test',
    }]);
    return reply({ devices: subscriptions.length, ...result });
  } catch (err) {
    console.error(err);
    return reply({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
