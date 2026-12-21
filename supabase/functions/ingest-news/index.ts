/**
 * 関連ニュースの取り込み
 *
 * POST { "market"?: "JP" | "US" }（省略すると両方）
 *
 * 日本株: Google ニュース RSS（社名で検索、直近7日）
 * 米国株: Finnhub /company-news（直近3日）
 * 見出し・リンク・配信元だけを news_items に保存する。同じ URL は入れ直さない。
 */
import { checkIngestSecret, json } from '../_shared/auth.ts';
import { createServiceClient, getWatchedInstruments, upsertNews, withRun } from '../_shared/db.ts';
import { addDays, dateIn, NEW_YORK } from '../_shared/dates.ts';
import { createDeadline, createRateLimiter } from '../_shared/http.ts';
import { buildJapaneseNewsQuery, fetchGoogleNews } from '../_shared/google-news.ts';
import { createFinnhubClient, normalizeFinnhubNews } from '../_shared/finnhub.ts';
import { type Market, type NewsRow, type TargetInstrument } from '../_shared/types.ts';

const TIME_BUDGET_MS = 120_000;
/** 1銘柄あたりの保存件数の上限 */
const MAX_PER_INSTRUMENT = 20;

Deno.serve(async (req) => {
  const denied = checkIngestSecret(req);
  if (denied) return denied;

  const body = await req.json().catch(() => ({})) as { market?: Market };
  const db = createServiceClient();

  try {
    const summary = await withRun(db, 'ingest-news', body, async () => {
      // 時間切れで毎回同じ銘柄だけが残らないように順番を混ぜる
      const targets = shuffle(await getWatchedInstruments(db, body.market));
      const deadline = createDeadline(TIME_BUDGET_MS);
      const finnhubKey = Deno.env.get('FINNHUB_API_KEY');
      const finnhub = finnhubKey ? createFinnhubClient({ apiKey: finnhubKey }) : null;
      const googleWait = createRateLimiter(30);

      let inserted = 0;
      const failed: string[] = [];
      const skipped: string[] = [];
      for (const t of targets) {
        if (deadline.exceeded()) {
          skipped.push(t.symbol);
          continue;
        }
        try {
          const items = await fetchNews(t, { finnhub, googleWait });
          if (items == null) {
            skipped.push(t.symbol);
            continue;
          }
          const latest = items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, MAX_PER_INSTRUMENT);
          inserted += await upsertNews(db, t.id, t.market === 'JP' ? 'google_news' : 'finnhub', latest);
        } catch (err) {
          // 1銘柄の失敗で全体を止めない
          console.error(`news ${t.market}:${t.symbol}`, err);
          failed.push(t.symbol);
        }
      }
      return { targets: targets.length, inserted, failed, skipped };
    });
    return json(summary);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});

async function fetchNews(
  t: TargetInstrument,
  deps: { finnhub: ReturnType<typeof createFinnhubClient> | null; googleWait: () => Promise<void> },
): Promise<NewsRow[] | null> {
  if (t.market === 'JP') {
    await deps.googleWait();
    return await fetchGoogleNews(buildJapaneseNewsQuery(t.name, t.symbol));
  }
  if (!deps.finnhub) return null;
  const today = dateIn(NEW_YORK);
  const news = await deps.finnhub.companyNews(t.symbol, addDays(today, -3), today);
  return news.map(normalizeFinnhubNews).filter((n): n is NewsRow => n != null);
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
