/**
 * 銘柄マスタの同期（週1回）
 *
 * POST { "market": "JP" | "US" }
 *
 * 日本株: J-Quants /equities/master（プライム・スタンダード・グロース）
 * 米国株: Finnhub /stock/symbol（主要取引所の普通株・ETF・ADR）
 * 一覧から消えた銘柄は is_active = false にする（ウォッチ済みのデータは残す）。
 */
import { checkIngestSecret, json, requireEnv } from '../_shared/auth.ts';
import { createServiceClient, upsertInstruments, withRun } from '../_shared/db.ts';
import { createJQuantsClient, normalizeJQuantsMaster } from '../_shared/jquants.ts';
import { createFinnhubClient, normalizeFinnhubSymbol } from '../_shared/finnhub.ts';
import { type InstrumentRow, type Market } from '../_shared/types.ts';

/** 取得結果がこれより少なければ API 側の異常とみなし、上場廃止の判定をしない */
const MIN_EXPECTED: Record<Market, number> = { JP: 3000, US: 5000 };

Deno.serve(async (req) => {
  const denied = checkIngestSecret(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({})) as { market?: Market };
  if (body.market !== 'JP' && body.market !== 'US') return json({ error: 'market must be JP or US' }, 400);
  const market = body.market;
  const db = createServiceClient();

  try {
    const summary = await withRun(db, 'sync-instruments', body, async () => {
      const rows = market === 'JP' ? await fetchJapan() : await fetchUs();
      // 同じ銘柄が複数行あれば最後の行を使う
      const unique = [...new Map(rows.map((r) => [r.symbol, r])).values()];
      const upserted = await upsertInstruments(db, unique);

      let deactivated = 0;
      if (unique.length >= MIN_EXPECTED[market]) {
        const listed = new Set(unique.map((r) => r.symbol));
        const { data, error } = await db.from('instruments').select('id, symbol').eq('market', market).eq(
          'is_active',
          true,
        );
        if (error) throw error;
        const gone = (data as { id: string; symbol: string }[]).filter((r) => !listed.has(r.symbol)).map((r) => r.id);
        for (let i = 0; i < gone.length; i += 500) {
          const { error: e } = await db.from('instruments').update({ is_active: false }).in(
            'id',
            gone.slice(i, i + 500),
          );
          if (e) throw e;
        }
        deactivated = gone.length;
      }
      return { market, fetched: rows.length, upserted, deactivated };
    });
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});

async function fetchJapan(): Promise<InstrumentRow[]> {
  const jq = createJQuantsClient({ apiKey: requireEnv('JQUANTS_API_KEY') });
  return (await jq.master()).map(normalizeJQuantsMaster).filter((r): r is InstrumentRow => r != null);
}

async function fetchUs(): Promise<InstrumentRow[]> {
  const finnhub = createFinnhubClient({ apiKey: requireEnv('FINNHUB_API_KEY') });
  return (await finnhub.usSymbols()).map(normalizeFinnhubSymbol).filter((r): r is InstrumentRow => r != null);
}
