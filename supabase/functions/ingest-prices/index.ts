/**
 * 日足の取り込み
 *
 * POST { "market": "JP" | "US", "backfillLimit"?: number }
 *
 * 日本株（既定: Yahoo Finance、無料・キー不要）
 *   1. 銘柄ごとに直近1か月の日足を取得して保存（取りこぼしも埋まる）
 *   2. 履歴が無い銘柄と、期間中に分割・併合があった銘柄は過去5年分を取り直す
 * 日本株（JP_PRICE_SOURCE=jquants のとき: J-Quants、Light 以上の有料プラン向け）
 *   1. 保存済みの最新日の翌日〜今日（最大14日）を日付指定で取得（1日あたり全銘柄が数リクエストで取れる）
 *   2. ウォッチされている銘柄だけ保存。調整係数が1以外（分割・併合）の銘柄は履歴を取り直す
 *   3. 履歴が無い銘柄は過去約3年分を銘柄指定で取得
 * 米国株（Finnhub ＋ 履歴は Tiingo か Yahoo Finance）
 *   1. 引け後の /quote を当日の日足として保存
 *   2. 前日終値が保存済みの値と大きくずれたら分割とみなし、履歴を取り直す
 *   3. 履歴が無い銘柄の過去約3年分を取得（TIINGO_API_KEY があれば Tiingo、無ければ Yahoo Finance）
 */
import { checkIngestSecret, errorMessage, json, requireEnv } from '../_shared/auth.ts';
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
import { createYahooClient, normalizeYahooChart, toYahooTicker } from '../_shared/yahoo.ts';
import { type DailyBarRow, type Market, type TargetInstrument } from '../_shared/types.ts';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 3年高値（押し目の基準）と移動平均（200日）の計算に足りる日数 */
const HISTORY_DAYS = 1120;
/** Yahoo の履歴の期間（Yahoo は 1y / 2y / 5y などから選ぶ。3年を含む 5y） */
const YAHOO_HISTORY_RANGE = '5y';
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
    return json({ error: errorMessage(err) }, 500);
  }
});

async function ingestJapan(db: SupabaseClient, backfillLimit: number): Promise<Record<string, unknown>> {
  const targets = await getWatchedInstruments(db, 'JP');
  if (targets.length === 0) return { market: 'JP', targets: 0 };
  return Deno.env.get('JP_PRICE_SOURCE') === 'jquants'
    ? await ingestJapanJQuants(db, targets, backfillLimit)
    : await ingestJapanYahoo(db, targets, backfillLimit);
}

/** Yahoo Finance: 銘柄ごとに取る。履歴が必要な銘柄を先に回す */
async function ingestJapanYahoo(
  db: SupabaseClient,
  targets: TargetInstrument[],
  backfillLimit: number,
): Promise<Record<string, unknown>> {
  const yahoo = createYahooClient({ perMinute: Number(Deno.env.get('YAHOO_RATE_PER_MINUTE') ?? 30) });
  const deadline = createDeadline(TIME_BUDGET_MS);
  const ordered = [...targets].sort((a, b) => Number(!!a.history_synced_at) - Number(!!b.history_synced_at));

  let rows = 0;
  let backfills = 0;
  const backfilled: string[] = [];
  const splits: string[] = [];
  const skipped: string[] = [];
  const failed: string[] = [];
  for (const t of ordered) {
    if (deadline.exceeded()) {
      skipped.push(t.symbol);
      continue;
    }
    try {
      const ticker = toYahooTicker('JP', t.symbol);
      let wantHistory = !t.history_synced_at && backfills < backfillLimit;
      let chart = await yahoo.dailyChart(ticker, wantHistory ? YAHOO_HISTORY_RANGE : '1mo');
      if (!chart) {
        skipped.push(t.symbol);
        continue;
      }
      let { bars, splitDates } = normalizeYahooChart(chart);
      // 分割・併合があったら、調整済みの過去分で上書きする
      if (!wantHistory && splitDates.length > 0) {
        splits.push(t.symbol);
        wantHistory = true;
        chart = await yahoo.dailyChart(ticker, YAHOO_HISTORY_RANGE);
        if (chart) ({ bars } = normalizeYahooChart(chart));
      }
      rows += await upsertDailyBars(db, bars.map((b) => ({ instrument_id: t.id, ...b })));
      if (wantHistory) {
        backfills++;
        backfilled.push(t.id);
      }
    } catch (err) {
      // 1銘柄の失敗で全体を止めない
      console.error(`yahoo JP:${t.symbol}`, err);
      failed.push(t.symbol);
    }
  }
  await setHistorySynced(db, backfilled, true);
  return {
    market: 'JP',
    source: 'yahoo',
    targets: targets.length,
    rows,
    backfilled: backfilled.length,
    splits,
    skipped,
    failed,
  };
}

/** J-Quants（有料プラン向け）: 日付指定でまとめて取る */
async function ingestJapanJQuants(
  db: SupabaseClient,
  targets: TargetInstrument[],
  backfillLimit: number,
): Promise<Record<string, unknown>> {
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
    source: 'jquants',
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

  // 3. 履歴（Tiingo のキーがあれば Tiingo、無ければ Yahoo Finance）
  const yahoo = tiingo ? null : createYahooClient({ perMinute: Number(Deno.env.get('YAHOO_RATE_PER_MINUTE') ?? 30) });
  const today = dateIn(NEW_YORK);
  const backfilled: string[] = [];
  const failed: string[] = [];
  let backfilledRows = 0;
  const needHistory = targets.filter((t) => !t.history_synced_at || split.has(t.id)).slice(0, backfillLimit);
  for (const t of needHistory) {
    if (deadline.exceeded()) break;
    try {
      let bars: DailyBarRow[] = [];
      if (tiingo) {
        bars = (await tiingo.dailyPrices(t.symbol, addDays(today, -HISTORY_DAYS), today)).map(normalizeTiingoPrice);
      } else {
        const chart = await yahoo!.dailyChart(toYahooTicker('US', t.symbol), YAHOO_HISTORY_RANGE);
        bars = chart ? normalizeYahooChart(chart).bars : [];
      }
      backfilledRows += await upsertDailyBars(db, bars.map((b) => ({ instrument_id: t.id, ...b })));
      backfilled.push(t.id);
    } catch (err) {
      console.error(`history US:${t.symbol}`, err);
      failed.push(t.symbol);
    }
  }
  await setHistorySynced(db, backfilled, true);

  return {
    market: 'US',
    targets: targets.length,
    rows: rows.length,
    skipped,
    splits: split.size,
    backfilled: backfilled.length,
    backfilledRows,
    failed,
    historySource: tiingo ? 'tiingo' : 'yahoo',
  };
}
