/**
 * アプリからの指標の手動更新
 *
 * POST（Authorization: Bearer <ログインのトークン>）
 *   → { targets, stale, updated, failed, remaining }
 *   → 429 { error, retryAfterSeconds }（同じ人が COOLDOWN_SECONDS 以内にもう一度押したとき）
 *
 * 押した本人がウォッチしている銘柄だけを、指標が FRESH_HOURS より古いものに絞って取り直す。
 * Yahoo への呼び出しは ingest-fundamentals と同じ間隔に抑え、連打は実行記録（ingest_runs）で断る。
 */
import { errorMessage } from '../_shared/auth.ts';
import { createServiceClient, withRun } from '../_shared/db.ts';
import { refreshStaleFundamentals } from '../_shared/fundamentals-run.ts';
import type { Market } from '../_shared/types.ts';

const JOB = 'refresh-fundamentals';
/** 同じ人が続けて押せるまでの秒数 */
const COOLDOWN_SECONDS = 120;
/** これより新しい指標は取り直さない（指標は四半期ごとにしか変わらない） */
const FRESH_HOURS = 1;
/** 1回の上限。アプリは待っているので短めに（60 回/分で約 45 銘柄） */
const TIME_BUDGET_MS = 45_000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'method not allowed' }, 405);

  try {
    const db = createServiceClient();
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return reply({ error: 'ログインしてください' }, 401);

    // 連打対策: この人の直近の実行から COOLDOWN_SECONDS たっていなければ断る
    const since = new Date(Date.now() - COOLDOWN_SECONDS * 1000).toISOString();
    const { data: recent, error: recentError } = await db
      .from('ingest_runs')
      .select('started_at')
      .eq('job', JOB)
      .eq('params->>user_id', user.id)
      .gte('started_at', since)
      .order('started_at', { ascending: false })
      .limit(1);
    if (recentError) throw recentError;
    if (recent && recent.length > 0) {
      const elapsed = (Date.now() - new Date(recent[0].started_at as string).getTime()) / 1000;
      const retryAfterSeconds = Math.max(1, Math.ceil(COOLDOWN_SECONDS - elapsed));
      return reply(
        { error: `さっき更新したところです。${retryAfterSeconds}秒後にもう一度押せます`, retryAfterSeconds },
        429,
      );
    }

    const summary = await withRun(db, JOB, { user_id: user.id }, async () => {
      const { data, error } = await db
        .from('watches')
        .select('instruments!inner(id, market, symbol)')
        .eq('user_id', user.id);
      if (error) throw error;
      const targets = (data as unknown as { instruments: { id: string; market: Market; symbol: string } }[])
        .map((r) => r.instruments);
      return await refreshStaleFundamentals(db, targets, { maxAgeHours: FRESH_HOURS, budgetMs: TIME_BUDGET_MS });
    });
    return reply(summary);
  } catch (err) {
    console.error(err);
    return reply({ error: errorMessage(err) }, 500);
  }
});
