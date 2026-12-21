/**
 * 日足の取り込み
 *
 * POST { "market": "JP" | "US", "backfillLimit"?: number }
 *
 * 日本株（J-Quants）
 *   1. 保存済みの最新日の翌日〜今日（最大10営業日）を日付指定で取得（1日あたり全銘柄が数リクエストで取れる）
 *   2. ウォッチされている銘柄だけ保存。調整係数が1以外（分割・併合）の銘柄は履歴を取り直す
 *   3. 履歴が無い銘柄は過去約400日分を銘柄指定で取得
 * 米国株（Finnhub + 任意で Tiingo）
 *   1. 引け後の /quote を当日の日足として保存
 *   2. 前日終値が保存済みの値と大きくずれたら分割とみなし、履歴を取り直す
 *   3. TIINGO_API_KEY があれば、履歴が無い銘柄の過去約400日分を取得
 */
import { checkIngestSecret, json, requireEnv } from '../_shared/auth.ts';
import {
  createServiceClient,
  getPreviousCloses,
  getWatchedInstruments,
  setHistorySynced,
  upsertDailyBars,
  withRun,
} from '../_shared/db.ts';
import { addDays, dateIn, NEW_YORK, TOKYO, weekdaysBetween } from '../_shared/dates.ts';
import { createDeadline } from '../_shared/http.ts';
import { createJQuantsClient, normalizeJQuantsBar, toJQuantsCode } from '../_shared/jquants.ts';
import { createFinnhubClient, quoteToDailyBar } from '../_shared/finnhub.ts';
import { createTiingoClient, normalizeTiingoPrice } from '../_shared/tiingo.ts';
import { type DailyBarRow, type Market } from '../_shared/types.ts';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 移動平均（200日）と直近高値の計算に足りる日数 */
const HISTORY_DAYS = 400;
/** 日々の取り込みでさかのぼる上限 */
const MAX_CATCHUP_DAYS = 14;
/** 分割とみなす前日終値のずれ */
const SPLIT_THRESHOLD = 0.2;
/** Edge Function の実行時間（無料枠 150 秒）に収める */
const TIME_BUDGET_MS = 120_000;

type Row = DailyBarRow & { instrument_id: string };

Deno.serve(async (req) => {
  const denied = checkIngestSecret(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({})) as { market?: Market; backfillLimit?: number };
  if (body.market !== 'JP' && body.market !== 'US') return json({ error: 'market must be JP or US' }, 400);
  const backfillLimit = Math.min(Math.max(body.backfillLimit ?? 20, 0), 100);

  const db = createServiceClient();
  try {
    const summary = await withRun(
      db,
      'ingest-prices',
      body,
      () => body.market === 'JP' ? ingestJapan(db, backfillLimit) : ingestUs(db, backfillLimit),
    );
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});

async function ingestJapan(db: SupabaseClient, backfillLimit: number): Promise<Record<string, unknown>> {
  const targets = await getWatchedInstruments(db, 'JP');
  if (targets.length === 0) return { market: 'JP', targets: 0 };

  const jq = createJQuantsClient({
    apiKey: requireEnv('JQUANTS_API_KEY'),
    perMinute: Number(Deno.env.get('JQUANTS_RATE_PER_MINUTE') ?? 55),
  });
  const deadline = createDeadline(TIME_BUDGET_MS);
  const bySymbol = new Map(targets.map((t) => [t.symbol, t]));
  const today = dateIn(TOKYO);

  // 1. 日付指定で最新分を取る
  const latest = await getPreviousCloses(db, targets.map((t) => t.id));
  const latestDate = [...latest.values()].map((v) => v.date).sort().at(-1);
  const from = latestDate && latestDate >= addDays(today, -MAX_CATCHUP_DAYS)
    ? addDays(latestDate, 1)
    : addDays(today, -MAX_CATCHUP_DAYS);
  const dates = weekdaysBetween(from, today);

  const rows: Row[] = [];
  const split = new Set<string>();
  for (const date of dates) {
    if (deadline.exceeded()) break;
    for (const raw of await jq.dailyBars({ date: date.replaceAll('-', '') })) {
      const n = normalizeJQuantsBar(raw);
      const target = n && bySymbol.get(n.symbol);
      if (!n || !target) continue;
      rows.push({ instrument_id: target.id, ...n.bar });
      if (n.splitOnThisDay) split.add(target.id);
    }
  }
  await upsertDailyBars(db, rows);

  // 2〜3. 分割があった銘柄と履歴が無い銘柄は、銘柄指定で過去分を取り直す
  const needHistory = targets.filter((t) => !t.history_synced_at || split.has(t.id)).slice(0, backfillLimit);
  const backfilled: string[] = [];
  let backfilledRows = 0;
  for (const t of needHistory) {
    if (deadline.exceeded()) break;
    const bars = await jq.dailyBars({
      code: toJQuantsCode(t.symbol),
      from: addDays(today, -HISTORY_DAYS).replaceAll('-', ''),
      to: today.replaceAll('-', ''),
    });
    const history = bars.map(normalizeJQuantsBar).filter((n) => n != null).map((n) => ({
      instrument_id: t.id,
      ...n!.bar,
    }));
    backfilledRows += await upsertDailyBars(db, history);
    backfilled.push(t.id);
  }
  await setHistorySynced(db, backfilled, true);

  return {
    market: 'JP',
    targets: targets.length,
    dates,
    rows: rows.length,
    splits: split.size,
    backfilled: backfilled.length,
    backfilledRows,
    pendingBackfill: targets.filter((t) => !t.history_synced_at).length - backfilled.length,
  };
}

async function ingestUs(db: SupabaseClient, backfillLimit: number): Promise<Record<string, unknown>> {
  const targets = await getWatchedInstruments(db, 'US');
  if (targets.length === 0) return { market: 'US', targets: 0 };

  const finnhub = createFinnhubClient({
    apiKey: requireEnv('FINNHUB_API_KEY'),
    perMinute: Number(Deno.env.get('FINNHUB_RATE_PER_MINUTE') ?? 55),
  });
  const tiingoKey = Deno.env.get('TIINGO_API_KEY');
  const tiingo = tiingoKey ? createTiingoClient({ apiKey: tiingoKey }) : null;
  const deadline = createDeadline(TIME_BUDGET_MS);
  const previous = await getPreviousCloses(db, targets.map((t) => t.id));

  // 1. 引け後の現在値 = 当日の日足
  const rows: Row[] = [];
  const split = new Set<string>();
  const skipped: string[] = [];
  for (const t of targets) {
    if (deadline.exceeded()) {
      skipped.push(t.symbol);
      continue;
    }
    const q = await finnhub.quote(t.symbol);
    const bar = quoteToDailyBar(q);
    if (!bar) {
      skipped.push(t.symbol);
      continue;
    }
    rows.push({ instrument_id: t.id, ...bar });
    // 2. 前日終値が保存済みの値と大きくずれていたら分割・併合とみなす
    const prev = previous.get(t.id);
    if (prev && prev.date < bar.date && q.pc > 0 && Math.abs(q.pc / prev.close - 1) > SPLIT_THRESHOLD) {
      split.add(t.id);
    }
  }
  await upsertDailyBars(db, rows);

  // 3. 履歴（Tiingo のキーがあるときだけ）
  const backfilled: string[] = [];
  let backfilledRows = 0;
  if (tiingo) {
    const today = dateIn(NEW_YORK);
    const needHistory = targets.filter((t) => !t.history_synced_at || split.has(t.id)).slice(0, backfillLimit);
    for (const t of needHistory) {
      if (deadline.exceeded()) break;
      const prices = await tiingo.dailyPrices(t.symbol, addDays(today, -HISTORY_DAYS), today);
      backfilledRows += await upsertDailyBars(
        db,
        prices.map((p) => ({ instrument_id: t.id, ...normalizeTiingoPrice(p) })),
      );
      backfilled.push(t.id);
    }
    await setHistorySynced(db, backfilled, true);
  } else if (split.size > 0) {
    console.warn(`split suspected but TIINGO_API_KEY is not set: ${[...split].join(',')}`);
  }

  return {
    market: 'US',
    targets: targets.length,
    rows: rows.length,
    skipped,
    splits: split.size,
    backfilled: backfilled.length,
    backfilledRows,
    historySource: tiingo ? 'tiingo' : 'none',
  };
}
