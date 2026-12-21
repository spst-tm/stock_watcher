/**
 * 銘柄の指標の取り込み（配当・売上成長・自己資本比率・ROE）
 *
 * POST { "maxAgeHours"?: number }
 *
 * ウォッチされている銘柄のうち、指標がまだ無いか maxAgeHours（既定 72 時間）より古いものを、
 * 古い順に時間の許すかぎり取り直す。Yahoo Finance（無料・キー不要）を1銘柄2回呼ぶ。
 * 指標は四半期ごとにしか変わらないので、1時間ごとに少しずつ回して全銘柄を数日で一巡させる。
 */
import { checkIngestSecret, errorMessage, json } from '../_shared/auth.ts';
import { createServiceClient, getWatchedInstruments, withRun } from '../_shared/db.ts';
import { fetchFundamentals } from '../_shared/fundamentals.ts';
import { createDeadline, createRateLimiter } from '../_shared/http.ts';
import { toYahooTicker } from '../_shared/yahoo.ts';

const TIME_BUDGET_MS = 110_000;

Deno.serve(async (req) => {
  const denied = checkIngestSecret(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({})) as { maxAgeHours?: number };
  const maxAgeHours = Math.min(Math.max(body.maxAgeHours ?? 72, 0), 24 * 30);
  const db = createServiceClient();

  try {
    const summary = await withRun(db, 'ingest-fundamentals', body, async () => {
      const targets = await getWatchedInstruments(db);
      const { data, error } = await db.from('instrument_fundamentals').select('instrument_id, updated_at');
      if (error) throw error;
      const updatedAt = new Map(
        (data as { instrument_id: string; updated_at: string }[]).map((r) => [r.instrument_id, r.updated_at]),
      );
      const threshold = new Date(Date.now() - maxAgeHours * 3600_000).toISOString();
      // まだ無い銘柄 → 古い銘柄の順
      const stale = targets
        .filter((t) => (updatedAt.get(t.id) ?? '') < threshold)
        .sort((a, b) => (updatedAt.get(a.id) ?? '').localeCompare(updatedAt.get(b.id) ?? ''));

      const deadline = createDeadline(TIME_BUDGET_MS);
      const wait = createRateLimiter(30);
      let updated = 0;
      const failed: string[] = [];
      for (const t of stale) {
        if (deadline.exceeded()) break;
        try {
          const row = await fetchFundamentals(toYahooTicker(t.market, t.symbol), { wait });
          const { error: upsertError } = await db
            .from('instrument_fundamentals')
            .upsert({ instrument_id: t.id, ...row, updated_at: new Date().toISOString() });
          if (upsertError) throw upsertError;
          updated++;
        } catch (err) {
          // 1銘柄の失敗で全体を止めない
          console.error(`fundamentals ${t.market}:${t.symbol}`, err);
          failed.push(`${t.market}:${t.symbol}`);
        }
      }
      return {
        targets: targets.length,
        stale: stale.length,
        updated,
        failed,
        remaining: stale.length - updated - failed.length,
      };
    });
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: errorMessage(err) }, 500);
  }
});
