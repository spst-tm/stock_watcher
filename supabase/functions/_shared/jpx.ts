/**
 * 日本取引所グループ（JPX）の「東証上場銘柄一覧」（日本株の銘柄マスタ）
 * https://www.jpx.co.jp/markets/statistics-equities/misc/01.html
 *
 * 公式・無料・キー不要。毎月更新の Excel（2026-12 時点は .xlsx。以前は .xls）。
 * ファイルの場所が変わっても追えるように、一覧ページからリンクを探して取る。
 * 列: 日付 / コード / 銘柄名 / 市場・商品区分 / 33業種コード / 33業種区分 / ...
 */
import * as XLSX from 'xlsx';
import { type InstrumentRow } from './types.ts';
import { type FetchLike, fetchWithRetry } from './http.ts';

export const JPX_LISTED_PAGE = 'https://www.jpx.co.jp/markets/statistics-equities/misc/01.html';
/** 一覧ページからリンクが見つからなかったときに使う */
export const JPX_LISTED_URL = 'https://www.jpx.co.jp/markets/statistics-equities/misc/tvdivq0000001vg2-att/data_j.xlsx';

/** 一覧ページの HTML から data_j.xls(x) のリンクを探す */
export function findJpxListedLink(html: string, pageUrl = JPX_LISTED_PAGE): string | null {
  const m = html.match(/href="([^"]*data_j\.xlsx?)"/i);
  return m ? new URL(m[1], pageUrl).toString() : null;
}

/** 市場・商品区分 → exchange 列の値。ここに無い区分（PRO Market、出資証券など）は取り込まない */
export function jpxSegmentToExchange(segment: string): string | null {
  if (segment.startsWith('プライム')) return 'プライム';
  if (segment.startsWith('スタンダード')) return 'スタンダード';
  if (segment.startsWith('グロース')) return 'グロース';
  if (segment.startsWith('ETF')) return 'ETF・ETN';
  if (segment.startsWith('REIT')) return 'REIT';
  return null;
}

export function normalizeJpxRow(row: Record<string, unknown>): InstrumentRow | null {
  const code = String(row['コード'] ?? '').trim();
  const name = String(row['銘柄名'] ?? '').trim();
  const exchange = jpxSegmentToExchange(String(row['市場・商品区分'] ?? '').trim());
  if (!/^[0-9A-Z]{4}$/.test(code) || !name || !exchange) return null;
  return { market: 'JP', symbol: code, name, name_en: null, exchange, currency: 'JPY', is_active: true };
}

/** .xls / .xlsx のどちらでも読める */
export function parseJpxListedXls(data: Uint8Array): InstrumentRow[] {
  const book = XLSX.read(data, { type: 'array' });
  const sheet = book.Sheets[book.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rows.map(normalizeJpxRow).filter((r): r is InstrumentRow => r != null);
}

export async function fetchJpxListed(opts: { url?: string; fetch?: FetchLike } = {}): Promise<InstrumentRow[]> {
  let url = opts.url;
  if (!url) {
    const page = await fetchWithRetry(JPX_LISTED_PAGE, {}, { fetch: opts.fetch });
    url = findJpxListedLink(await page.text()) ?? JPX_LISTED_URL;
  }
  const res = await fetchWithRetry(url, {}, { fetch: opts.fetch });
  return parseJpxListedXls(new Uint8Array(await res.arrayBuffer()));
}
