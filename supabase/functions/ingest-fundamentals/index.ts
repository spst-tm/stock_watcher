/**
 * 銘柄の指標の取り込み（配当・売上成長・自己資本比率・ROE）
 *
 * POST { "maxAgeHours"?: number }
 *
 * ウォッチされている銘柄のうち、指標がまだ無いか maxAgeHours（既定 72 時間）より古いものを、
 * 古い順に時間の許すかぎり取り直す。Yahoo Finance（無料・キー不要）を1銘柄2回呼ぶ。
 * 指標は四半期ごとにしか変わらないので、1時間ごとに少しずつ回して全銘柄を数日で一巡させる。
 * アプリからの手動更新は refresh-fundamentals。
 */
import { checkIngestSecret, errorMessage, json } from '../_shared/auth.ts';
import { createServiceClient, getWatchedInstruments, withRun } from '../_shared/db.ts';
import { refreshStaleFundamentals } from '../_shared/fundamentals-run.ts';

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
      return await refreshStaleFundamentals(db, targets, { maxAgeHours, budgetMs: TIME_BUDGET_MS });
    });
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: errorMessage(err) }, 500);
  }
});
