/**
 * 押し目到達・接近・急落の判定と、Web Push の送信
 *
 * POST { "market": "JP" | "US", "dryRun"?: boolean }
 *
 * 株価の取り込み（ingest-prices）の 20 分後に pg_cron から呼ぶ。
 *   1. その市場のウォッチと押し目の段、直近約1年の日足を読む
 *   2. アプリと同じ規則で判定し（_shared/alerts.ts）、alert_events の履歴で同じ条件を間引く
 *   3. 新しいアラートを alert_events に記録し、本人の端末（push_subscriptions）に通知する
 * 急落は、その日の日足が取り込めた銘柄だけで判定する（取り込みが止まった日に古い急落を鳴らさない）。
 * dryRun なら記録も送信もせず、判定結果だけを返す。
 */
import { checkIngestSecret, json } from '../_shared/auth.ts';
import { chunk, createServiceClient, withRun } from '../_shared/db.ts';
import { addDays, dateIn, NEW_YORK, TOKYO } from '../_shared/dates.ts';
import {
  type AlertCandidate,
  type Bar,
  type BaseRef,
  buildUserPushes,
  type Currency,
  dedupeAlerts,
  type DipInput,
  evaluateWatchAlerts,
  type PastAlert,
} from '../_shared/alerts.ts';
import { getSubscriptions, sendToSubscriptions } from '../_shared/push.ts';
import type { Market } from '../_shared/types.ts';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 3年高値（750 本）と 200 日移動平均に足りる本数 */
const BARS_NEEDED = 760;

type WatchRecord = {
  id: string;
  user_id: string;
  base_price: number | string | null;
  base_ref: BaseRef | null;
  instrument: { id: string; market: Market; name: string; currency: Currency };
};

type DipRecord = {
  id: string;
  watch_id: string;
  step: number;
  kind: DipInput['kind'];
  value: number | string;
  status: DipInput['status'];
};

Deno.serve(async (req) => {
  const denied = checkIngestSecret(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({})) as { market?: Market; dryRun?: boolean };
  if (body.market !== 'JP' && body.market !== 'US') return json({ error: 'market must be JP or US' }, 400);

  const db = createServiceClient();
  try {
    const summary = await withRun(db, 'evaluate-alerts', body, () => evaluate(db, body.market!, !!body.dryRun));
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});

async function evaluate(db: SupabaseClient, market: Market, dryRun: boolean): Promise<Record<string, unknown>> {
  const now = new Date();
  const today = dateIn(market === 'JP' ? TOKYO : NEW_YORK, now);

  // 1. ウォッチ・押し目・日足
  const { data: watchData, error: watchError } = await db
    .from('watches')
    .select('id, user_id, base_price, base_ref, instrument:instruments!inner(id, market, name, currency)')
    .eq('instrument.market', market);
  if (watchError) throw watchError;
  const watches = watchData as unknown as WatchRecord[];
  if (watches.length === 0) return { market, watches: 0 };

  const dipsByWatch = new Map<string, DipInput[]>();
  for (const ids of chunk(watches.map((w) => w.id), 200)) {
    const { data, error } = await db
      .from('dip_levels')
      .select('id, watch_id, step, kind, value, status')
      .in('watch_id', ids)
      .eq('status', 'pending');
    if (error) throw error;
    for (const d of data as DipRecord[]) {
      const list = dipsByWatch.get(d.watch_id) ?? [];
      list.push({ id: d.id, step: d.step, kind: d.kind, value: Number(d.value), status: d.status });
      dipsByWatch.set(d.watch_id, list);
    }
  }

  const instrumentIds = [...new Set(watches.map((w) => w.instrument.id))];
  const barsByInstrument = new Map<string, Bar[]>();
  const since = addDays(today, -1120);
  await Promise.all(instrumentIds.map(async (id) => {
    const { data, error } = await db
      .from('daily_prices')
      .select('date, high, close')
      .eq('instrument_id', id)
      .gte('date', since)
      .order('date', { ascending: false })
      .limit(BARS_NEEDED);
    if (error) throw error;
    const bars = (data as { date: string; high: number | string | null; close: number | string }[])
      .map((r) => ({ date: r.date, high: r.high == null ? null : Number(r.high), close: Number(r.close) }))
      .reverse();
    barsByInstrument.set(id, bars);
  }));

  // 2. 判定と間引き
  const { data: pastData, error: pastError } = await db
    .from('alert_events')
    .select('kind, watch_id, dip_level_id, triggered_at')
    .in('watch_id', watches.map((w) => w.id))
    .or(`kind.eq.dip_reached,triggered_at.gte.${new Date(now.getTime() - 8 * 24 * 3600 * 1000).toISOString()}`);
  if (pastError) throw pastError;
  const past: PastAlert[] =
    (pastData as { kind: PastAlert['kind']; watch_id: string; dip_level_id: string | null; triggered_at: string }[])
      .map((p) => ({ kind: p.kind, watchId: p.watch_id, dipLevelId: p.dip_level_id, triggeredAt: p.triggered_at }));

  const fresh: { alert: AlertCandidate; watch: WatchRecord; priceDate: string }[] = [];
  let stale = 0;
  for (const watch of watches) {
    const bars = barsByInstrument.get(watch.instrument.id) ?? [];
    const latest = bars.at(-1);
    if (!latest) continue;
    const prev = bars.at(-2);
    const isToday = latest.date === today;
    if (!isToday) stale++;
    const candidates = evaluateWatchAlerts({
      watchId: watch.id,
      basePrice: watch.base_price == null ? null : Number(watch.base_price),
      baseRef: watch.base_ref ?? 'high_1y',
      dips: dipsByWatch.get(watch.id) ?? [],
      bars,
      // 当日の日足が無いときは急落を判定しない（前日比 0 として扱う）
      quote: { price: latest.close, changeRate: isToday && prev && prev.close > 0 ? latest.close / prev.close - 1 : 0 },
    });
    for (const alert of dedupeAlerts(candidates, past, now)) fresh.push({ alert, watch, priceDate: latest.date });
  }

  const counts = {
    dip_reached: fresh.filter((f) => f.alert.kind === 'dip_reached').length,
    dip_near: fresh.filter((f) => f.alert.kind === 'dip_near').length,
    sharp_drop: fresh.filter((f) => f.alert.kind === 'sharp_drop').length,
  };
  if (dryRun || fresh.length === 0) {
    return {
      market,
      today,
      dryRun,
      watches: watches.length,
      staleInstruments: stale,
      alerts: counts,
      ...(dryRun ? { preview: fresh.map((f) => ({ name: f.watch.instrument.name, ...f.alert })) } : {}),
    };
  }

  // 3. 記録して送る
  const { error: insertError } = await db.from('alert_events').insert(fresh.map((f) => ({
    user_id: f.watch.user_id,
    watch_id: f.watch.id,
    dip_level_id: f.alert.dipLevelId,
    kind: f.alert.kind,
    price: f.alert.price,
    step: f.alert.step,
    target_price: f.alert.targetPrice,
    rate: f.alert.rate,
    price_date: f.priceDate,
    triggered_at: now.toISOString(),
  })));
  if (insertError) throw insertError;

  const byUser = new Map<string, typeof fresh>();
  for (const f of fresh) byUser.set(f.watch.user_id, [...(byUser.get(f.watch.user_id) ?? []), f]);
  const subscriptions = await getSubscriptions(db, [...byUser.keys()]);

  const push = { users: byUser.size, devices: subscriptions.length, sent: 0, failed: 0, removed: 0 };
  const delivered: string[] = [];
  for (const [userId, items] of byUser) {
    const payloads = buildUserPushes(items.map((i) => ({ alert: i.alert, instrument: i.watch.instrument })));
    const r = await sendToSubscriptions(db, subscriptions.filter((s) => s.user_id === userId), payloads);
    push.sent += r.sent;
    push.failed += r.failed;
    push.removed += r.removed;
    if (r.sent > 0) delivered.push(userId);
  }
  if (delivered.length > 0) {
    const { error } = await db.from('alert_events').update({ pushed_at: new Date().toISOString() })
      .in('user_id', delivered)
      .eq('triggered_at', now.toISOString());
    if (error) console.error('pushed_at', error);
  }

  return { market, today, watches: watches.length, staleInstruments: stale, alerts: counts, push };
}
