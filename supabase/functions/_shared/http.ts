/** HTTP の共通処理（リトライとレート制限） */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    readonly body: string,
  ) {
    super(`HTTP ${status} ${redact(url)}: ${body.slice(0, 200)}`);
  }
}

/** ログに API キーを残さない */
function redact(url: string): string {
  return url.replace(/([?&](?:token|apikey|api_key)=)[^&]+/gi, '$1***');
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * 429 / 5xx / ネットワークエラーのときに指数バックオフでやり直す fetch。
 * 4xx（429 以外）はやり直さずに HttpError を投げる。
 */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  opts: { retries?: number; baseDelayMs?: number; fetch?: FetchLike } = {},
): Promise<Response> {
  const { retries = 3, baseDelayMs = 1000, fetch: f = fetch } = opts;
  for (let attempt = 0;; attempt++) {
    let res: Response;
    try {
      res = await f(url, { ...init, signal: init.signal ?? AbortSignal.timeout(30_000) });
    } catch (err) {
      if (attempt >= retries) throw err;
      await sleep(baseDelayMs * 2 ** attempt);
      continue;
    }
    if (res.ok) return res;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) {
      throw new HttpError(res.status, url, await res.text().catch(() => ''));
    }
    await res.body?.cancel();
    const retryAfter = Number(res.headers.get('retry-after'));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : baseDelayMs * 2 ** attempt);
  }
}

/** 1分あたりの回数を超えないように間隔をあける */
export function createRateLimiter(perMinute: number) {
  const interval = 60_000 / perMinute;
  let next = 0;
  return async function wait() {
    const now = Date.now();
    const at = Math.max(now, next);
    next = at + interval;
    if (at > now) await sleep(at - now);
  };
}

/** Edge Function の実行時間の上限に収めるための残り時間チェック */
export function createDeadline(budgetMs: number) {
  const end = Date.now() + budgetMs;
  return { exceeded: () => Date.now() >= end };
}
