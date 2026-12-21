/**
 * 取り込み用 Edge Functions の認証。
 * pg_cron から x-ingest-secret ヘッダーで共有シークレットを送る（config.toml で verify_jwt = false）。
 */

function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

/** 認証に失敗したらエラーの Response、成功したら null */
export function checkIngestSecret(req: Request): Response | null {
  const expected = Deno.env.get('INGEST_SECRET');
  if (!expected) return json({ error: 'INGEST_SECRET is not configured' }, 500);
  const given = req.headers.get('x-ingest-secret') ?? '';
  if (!timingSafeEqual(given, expected)) return json({ error: 'unauthorized' }, 401);
  return null;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Error 以外（supabase-js の PostgrestError などのオブジェクト）も読める文字列にする */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object') {
    const e = err as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };
    if (typeof e.message === 'string') {
      return [e.code && `[${e.code}]`, e.message, e.details, e.hint].filter(Boolean).join(' ');
    }
    try {
      return JSON.stringify(err);
    } catch {
      // 循環参照など
    }
  }
  return String(err);
}
