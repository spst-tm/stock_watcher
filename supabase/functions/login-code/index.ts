/**
 * ホーム画面に追加した Web 版（iPhone）にログインするためのコード
 *
 * iPhone のホーム画面のアプリは Safari とログイン状態を共有しない。メールのリンクは Safari で開くので、
 * Safari 側だけがログインする。そこで、Safari でログイン済みの本人にだけ、同じメールアドレスの
 * ワンタイムコード（Supabase Auth の email OTP）を発行して見せる。ホーム画面のアプリでそのコードを入れると
 * verifyOtp でログインできる。メールは送らない（無料プランの標準メールではコードをメールに載せられないため）。
 *
 * POST（Authorization: Bearer <ログインのトークン>）→ { code, expiresInSeconds }
 */
import { createServiceClient } from '../_shared/db.ts';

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
    if (!user?.email) return reply({ error: 'ログインしてください' }, 401);

    const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email: user.email });
    if (error) throw error;
    const code = data.properties?.email_otp;
    if (!code) throw new Error('コードを発行できませんでした');
    // Supabase Auth の OTP の有効期限（既定 1 時間）
    return reply({ code, expiresInSeconds: Number(Deno.env.get('LOGIN_CODE_TTL_SECONDS') ?? 3600) });
  } catch (err) {
    console.error(err);
    return reply({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
