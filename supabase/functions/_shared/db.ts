/** service_role で Supabase に書き込む処理 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { type DailyBarRow, type InstrumentRow, type Market, type NewsRow, type TargetInstrument } from './types.ts';
import { requireEnv } from './auth.ts';

export function createServiceClient(): SupabaseClient {
  // Edge Functions には SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY が自動で入る
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** 誰かがウォッチしている銘柄 */
export async function getWatchedInstruments(db: SupabaseClient, market?: Market): Promise<TargetInstrument[]> {
  let q = db.from('watched_instruments').select('id, market, symbol, name, history_synced_at');
  if (market) q = q.eq('market', market);
  const { data, error } = await q.order('symbol');
  if (error) throw error;
  return data as TargetInstrument[];
}

export async function upsertDailyBars(
  db: SupabaseClient,
  rows: (DailyBarRow & { instrument_id: string })[],
): Promise<number> {
  for (const part of chunk(rows, 1000)) {
    const { error } = await db.from('daily_prices').upsert(part, { onConflict: 'instrument_id,date' });
    if (error) throw error;
  }
  return rows.length;
}

export async function upsertNews(
  db: SupabaseClient,
  instrumentId: string,
  provider: 'finnhub' | 'google_news',
  items: NewsRow[],
): Promise<number> {
  if (items.length === 0) return 0;
  const rows = items.map((n) => ({
    instrument_id: instrumentId,
    provider,
    title: n.title,
    url: n.url,
    source: n.source,
    published_at: n.publishedAt,
  }));
  const { data, error } = await db
    .from('news_items')
    .upsert(rows, { onConflict: 'instrument_id,url', ignoreDuplicates: true })
    .select('id');
  if (error) throw error;
  return data?.length ?? 0;
}

export async function upsertInstruments(db: SupabaseClient, rows: InstrumentRow[]): Promise<number> {
  const now = new Date().toISOString();
  for (const part of chunk(rows, 500)) {
    const { error } = await db
      .from('instruments')
      .upsert(part.map((r) => ({ ...r, updated_at: now })), { onConflict: 'market,symbol' });
    if (error) throw error;
  }
  return rows.length;
}

export async function setHistorySynced(db: SupabaseClient, ids: string[], synced: boolean): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await db
    .from('instruments')
    .update({ history_synced_at: synced ? new Date().toISOString() : null })
    .in('id', ids);
  if (error) throw error;
}

/** 銘柄ごとに、ある日付より前の直近の終値 */
export async function getPreviousCloses(
  db: SupabaseClient,
  ids: string[],
): Promise<Map<string, { date: string; close: number }>> {
  const out = new Map<string, { date: string; close: number }>();
  if (ids.length === 0) return out;
  const { data, error } = await db.rpc('get_latest_quotes', { instrument_ids: ids });
  if (error) throw error;
  for (const r of data as { instrument_id: string; date: string; close: number }[]) {
    out.set(r.instrument_id, { date: r.date, close: Number(r.close) });
  }
  return out;
}

/** 実行記録で包む。失敗しても記録を残してから投げ直す */
export async function withRun<T extends Record<string, unknown>>(
  db: SupabaseClient,
  job: string,
  params: Record<string, unknown>,
  run: () => Promise<T>,
): Promise<T> {
  const { data, error } = await db.from('ingest_runs').insert({ job, params }).select('id').single();
  if (error) throw error;
  const id = data.id as number;
  try {
    const summary = await run();
    await db.from('ingest_runs').update({ status: 'succeeded', summary, finished_at: new Date().toISOString() })
      .eq('id', id);
    return summary;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db.from('ingest_runs').update({ status: 'failed', error: message, finished_at: new Date().toISOString() })
      .eq('id', id);
    throw err;
  }
}
