/**
 * Google ニュース RSS（日本株の関連ニュース）
 *
 * 見出し・リンク・配信元だけを保存し、本文は保存しない。
 * 公式 API ではないので、1銘柄ずつ間隔をあけて取りに行く。
 */
import { type NewsRow } from './types.ts';
import { type FetchLike, fetchWithRetry } from './http.ts';

/** 社名の検索語。「株式会社」などを外し、完全一致の引用符で囲む */
export function buildJapaneseNewsQuery(name: string, symbol: string): string {
  const core = name
    .replace(/株式会社|（株）|\(株\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return `"${core}" OR "${symbol}" when:7d`;
}

export function buildGoogleNewsUrl(query: string): string {
  const params = new URLSearchParams({ q: query, hl: 'ja', gl: 'JP', ceid: 'JP:ja' });
  return `https://news.google.com/rss/search?${params}`;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeXml(text: string): string {
  return text
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .trim();
}

function tag(block: string, name: string): string | null {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decodeXml(m[1]) : null;
}

/** RSS の <item> を取り出す。見出し末尾の「 - 配信元」は外す */
export function parseGoogleNewsRss(xml: string): NewsRow[] {
  const out: NewsRow[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const rawTitle = tag(block, 'title');
    const link = tag(block, 'link');
    const pubDate = tag(block, 'pubDate');
    const source = tag(block, 'source');
    if (!rawTitle || !link || !pubDate) continue;
    const published = new Date(pubDate);
    if (Number.isNaN(published.getTime())) continue;
    const suffix = source ? ` - ${source}` : null;
    const title = suffix && rawTitle.endsWith(suffix) ? rawTitle.slice(0, -suffix.length) : rawTitle;
    out.push({ title, url: link, source, publishedAt: published.toISOString() });
  }
  return out;
}

export async function fetchGoogleNews(query: string, opts: { fetch?: FetchLike } = {}): Promise<NewsRow[]> {
  const res = await fetchWithRetry(buildGoogleNewsUrl(query), {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; stock-watcher/1.0)' },
  }, { fetch: opts.fetch, retries: 2 });
  return parseGoogleNewsRss(await res.text());
}
