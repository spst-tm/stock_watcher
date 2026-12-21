/** 指標の取り直し（ingest-fundamentals と refresh-fundamentals で共通） */
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchFundamentals } from './fundamentals.ts';
import { createDeadline, createRateLimiter } from './http.ts';
import type { TargetInstrument } from './types.ts';
import { toYahooTicker } from './yahoo.ts';

/** Yahoo への呼び出しの上限（1分あたり。1銘柄2回） */
export const FUNDAMENTALS_REQUESTS_PER_MINUTE = 60;

export type FundamentalsRefreshSummary = {
  targets: number;
  stale: number;
  updated: number;
  failed: string[];
  remaining: number;
};

/**
 * 指標がまだ無いか maxAgeHours より古い銘柄を、まだ無い → 古い順に、時間の許すかぎり取り直す。
 */
export async function refreshStaleFundamentals(
  db: SupabaseClient,
  targets: Pick<TargetInstrument, 'id' | 'market' | 'symbol'>[],
  opts: { maxAgeHours: number; budgetMs: number },
): Promise<FundamentalsRefreshSummary> {
  const updatedAt = new Map<string, string>();
  if (targets.length > 0) {
    const { data, error } = await db
      .from('instrument_fundamentals')
      .select('instrument_id, updated_at')
      .in('instrument_id', targets.map((t) => t.id));
    if (error) throw error;
    for (const r of data as { instrument_id: string; updated_at: string }[]) {
      updatedAt.set(r.instrument_id, r.updated_at);
    }
  }
  const threshold = new Date(Date.now() - opts.maxAgeHours * 3600_000).toISOString();
  const stale = targets
    .filter((t) => (updatedAt.get(t.id) ?? '') < threshold)
    .sort((a, b) => (updatedAt.get(a.id) ?? '').localeCompare(updatedAt.get(b.id) ?? ''));

  const deadline = createDeadline(opts.budgetMs);
  const wait = createRateLimiter(FUNDAMENTALS_REQUESTS_PER_MINUTE);
  let updated = 0;
  const failed: string[] = [];
  for (const t of stale) {
    if (deadline.exceeded()) break;
    try {
      const row = await fetchFundamentals(toYahooTicker(t.market, t.symbol), { wait });
      const { error } = await db
        .from('instrument_fundamentals')
        .upsert({ instrument_id: t.id, ...row, updated_at: new Date().toISOString() });
      if (error) throw error;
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
}
