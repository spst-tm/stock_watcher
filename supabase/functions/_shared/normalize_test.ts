import { assertEquals } from '@std/assert';
import { errorMessage } from './auth.ts';
import { addDays, normalizeDate, unixToDateIn, weekdaysBetween } from './dates.ts';
import { fromJQuantsCode, normalizeJQuantsBar, normalizeJQuantsMaster, toJQuantsCode } from './jquants.ts';
import { normalizeFinnhubNews, normalizeFinnhubSymbol, quoteToDailyBar } from './finnhub.ts';
import { normalizeTiingoPrice, toTiingoTicker } from './tiingo.ts';
import { buildJapaneseNewsQuery, parseGoogleNewsRss } from './google-news.ts';
import { createDeadline, fetchWithRetry, HttpError } from './http.ts';
import { normalizeYahooChart, toYahooTicker } from './yahoo.ts';
import { findJpxListedLink, jpxSegmentToExchange, parseJpxListedXls } from './jpx.ts';
import * as XLSX from 'xlsx';

Deno.test('dates', () => {
  assertEquals(addDays('2026-12-31', 1), '2027-01-01');
  assertEquals(normalizeDate('20261218'), '2026-12-18');
  assertEquals(normalizeDate('2026-12-18T00:00:00.000Z'), '2026-12-18');
  // 2026-12-18 16:00 ET = 21:00 UTC
  assertEquals(unixToDateIn('America/New_York', Date.UTC(2026, 11, 18, 21, 0) / 1000), '2026-12-18');
  // 同じ時刻は東京では翌日
  assertEquals(unixToDateIn('Asia/Tokyo', Date.UTC(2026, 11, 18, 21, 0) / 1000), '2026-12-19');
  assertEquals(weekdaysBetween('2026-12-18', '2026-12-21'), ['2026-12-18', '2026-12-21']);
});

Deno.test('J-Quants コード変換', () => {
  assertEquals(toJQuantsCode('7203'), '72030');
  assertEquals(toJQuantsCode('130A'), '130A0');
  assertEquals(fromJQuantsCode('72030'), '7203');
  assertEquals(fromJQuantsCode('130A0'), '130A');
});

Deno.test('J-Quants 日足は調整済みの値を使い、分割日を検出する', () => {
  const base = {
    Date: '2026-12-18',
    Code: '72030',
    O: 3000,
    H: 3100,
    L: 2950,
    C: 3050,
    Vo: 1000,
    AdjFactor: 1,
    AdjO: 3000,
    AdjH: 3100,
    AdjL: 2950,
    AdjC: 3050,
    AdjVo: 1000,
  };
  assertEquals(normalizeJQuantsBar(base), {
    symbol: '7203',
    bar: { date: '2026-12-18', open: 3000, high: 3100, low: 2950, close: 3050, volume: 1000 },
    splitOnThisDay: false,
  });
  assertEquals(normalizeJQuantsBar({ ...base, AdjFactor: 0.2 })?.splitOnThisDay, true);
  // 売買なし
  assertEquals(normalizeJQuantsBar({ ...base, C: null, AdjC: null }), null);
});

Deno.test('J-Quants 銘柄一覧は主要3市場だけ', () => {
  const row = {
    Date: '2026-12-18',
    Code: '72030',
    CoName: 'トヨタ自動車',
    CoNameEn: 'TOYOTA MOTOR',
    Mkt: '0111',
    MktNm: 'プライム',
  };
  assertEquals(normalizeJQuantsMaster(row), {
    market: 'JP',
    symbol: '7203',
    name: 'トヨタ自動車',
    name_en: 'TOYOTA MOTOR',
    exchange: 'プライム',
    currency: 'JPY',
    is_active: true,
  });
  assertEquals(normalizeJQuantsMaster({ ...row, Mkt: '0109' }), null);
});

Deno.test('Finnhub quote → 日足（ET の日付）', () => {
  const t = Date.UTC(2026, 11, 18, 21, 0) / 1000;
  assertEquals(quoteToDailyBar({ c: 190.5, d: 1, dp: 0.5, h: 191, l: 188, o: 189, pc: 189.5, t }), {
    date: '2026-12-18',
    open: 189,
    high: 191,
    low: 188,
    close: 190.5,
    volume: null,
  });
  // 存在しない銘柄
  assertEquals(quoteToDailyBar({ c: 0, d: null, dp: null, h: 0, l: 0, o: 0, pc: 0, t: 0 }), null);
});

Deno.test('Finnhub ニュースと銘柄一覧', () => {
  assertEquals(
    normalizeFinnhubNews({
      category: 'company',
      datetime: 1766091600,
      headline: ' Apple unveils ',
      id: 1,
      related: 'AAPL',
      source: 'Reuters',
      summary: '...',
      url: 'https://example.com/a',
    }),
    {
      title: 'Apple unveils',
      url: 'https://example.com/a',
      source: 'Reuters',
      publishedAt: '2025-12-18T21:00:00.000Z',
    },
  );
  const sym = {
    symbol: 'AAPL',
    description: 'APPLE INC',
    displaySymbol: 'AAPL',
    type: 'Common Stock',
    mic: 'XNAS',
    currency: 'USD',
  };
  assertEquals(normalizeFinnhubSymbol(sym)?.exchange, 'NASDAQ');
  assertEquals(normalizeFinnhubSymbol({ ...sym, mic: 'OOTC' }), null);
  assertEquals(normalizeFinnhubSymbol({ ...sym, type: 'Warrant' }), null);
});

Deno.test('Tiingo', () => {
  assertEquals(toTiingoTicker('BRK.B'), 'BRK-B');
  assertEquals(
    normalizeTiingoPrice({
      date: '2026-12-18T00:00:00.000Z',
      open: 400,
      high: 410,
      low: 395,
      close: 405,
      volume: 100,
      adjOpen: 100,
      adjHigh: 102.5,
      adjLow: 98.75,
      adjClose: 101.25,
      adjVolume: 400.4,
      divCash: 0,
      splitFactor: 1,
    }),
    { date: '2026-12-18', open: 100, high: 102.5, low: 98.75, close: 101.25, volume: 400 },
  );
});

Deno.test('Google ニュース RSS', () => {
  assertEquals(buildJapaneseNewsQuery('トヨタ自動車株式会社', '7203'), '"トヨタ自動車" OR "7203" when:7d');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss><channel><title>x</title>
    <item><title>トヨタ、新型EVを発表 &amp; 増産へ - 日本経済新聞</title><link>https://news.google.com/rss/articles/abc</link>
    <guid isPermaLink="false">abc</guid><pubDate>Fri, 18 Dec 2026 06:00:00 GMT</pubDate>
    <source url="https://www.nikkei.com">日本経済新聞</source></item>
    <item><title><![CDATA[壊れた日付]]></title><link>https://example.com</link><pubDate>not a date</pubDate></item>
  </channel></rss>`;
  assertEquals(parseGoogleNewsRss(xml), [{
    title: 'トヨタ、新型EVを発表 & 増産へ',
    url: 'https://news.google.com/rss/articles/abc',
    source: '日本経済新聞',
    publishedAt: '2026-12-18T06:00:00.000Z',
  }]);
});

Deno.test('fetchWithRetry は 429 をやり直し、404 はすぐ投げる', async () => {
  let calls = 0;
  const flaky = (_: string) => {
    calls++;
    return Promise.resolve(calls < 3 ? new Response('slow down', { status: 429 }) : new Response('ok'));
  };
  const res = await fetchWithRetry('https://x.test/?token=secret', {}, { fetch: flaky, baseDelayMs: 1 });
  assertEquals(await res.text(), 'ok');
  assertEquals(calls, 3);

  const notFound = () => Promise.resolve(new Response('nope', { status: 404 }));
  try {
    await fetchWithRetry('https://x.test/?token=secret', {}, { fetch: notFound, baseDelayMs: 1 });
    throw new Error('should throw');
  } catch (err) {
    assertEquals(err instanceof HttpError && err.status, 404);
    // API キーをエラーに残さない
    assertEquals((err as Error).message.includes('secret'), false);
  }
  assertEquals(createDeadline(0).exceeded(), true);
});

Deno.test('Yahoo Finance チャート → 日足（取引所の現地日付、終値なしは捨てる）', () => {
  assertEquals(toYahooTicker('JP', '7203'), '7203.T');
  assertEquals(toYahooTicker('US', 'BRK.B'), 'BRK-B');
  // 09:00 JST = 00:00 UTC
  const d17 = Date.UTC(2026, 11, 17, 0, 0) / 1000;
  const d18 = Date.UTC(2026, 11, 18, 0, 0) / 1000;
  const d18late = Date.UTC(2026, 11, 18, 6, 0) / 1000;
  const result = normalizeYahooChart({
    meta: { symbol: '7203.T', currency: 'JPY', exchangeTimezoneName: 'Asia/Tokyo' },
    timestamp: [d17 - 86400, d17, d18, d18late],
    indicators: {
      quote: [{
        open: [null, 2800, 2850, 2850],
        high: [null, 2860, 2900, 2910],
        low: [null, 2790, 2840, 2840],
        close: [null, 2845.0000001, 2880, 2895],
        volume: [null, 100, 200, 300],
      }],
    },
    events: { splits: { [d17]: { date: d17, numerator: 5, denominator: 1 } } },
  });
  assertEquals(result.bars, [
    { date: '2026-12-17', open: 2800, high: 2860, low: 2790, close: 2845, volume: 100 },
    // 同じ日付が2本あれば後の行
    { date: '2026-12-18', open: 2850, high: 2910, low: 2840, close: 2895, volume: 300 },
  ]);
  assertEquals(result.splitDates, ['2026-12-17']);
});

Deno.test('JPX 上場銘柄一覧（xls）', () => {
  assertEquals(jpxSegmentToExchange('プライム（内国株式）'), 'プライム');
  assertEquals(jpxSegmentToExchange('PRO Market'), null);
  assertEquals(
    findJpxListedLink('<a href="/markets/statistics-equities/misc/tvdivq0000001vg2-att/data_j.xlsx">一覧</a>'),
    'https://www.jpx.co.jp/markets/statistics-equities/misc/tvdivq0000001vg2-att/data_j.xlsx',
  );
  const sheet = XLSX.utils.json_to_sheet([
    { '日付': 20261130, 'コード': 7203, '銘柄名': 'トヨタ自動車', '市場・商品区分': 'プライム（内国株式）' },
    { '日付': 20261130, 'コード': '130A', '銘柄名': 'Veritas In Silico', '市場・商品区分': 'グロース（内国株式）' },
    {
      '日付': 20261130,
      'コード': 1306,
      '銘柄名': 'ＮＥＸＴ ＦＵＮＤＳ ＴＯＰＩＸ連動型上場投信',
      '市場・商品区分': 'ETF・ETN',
    },
    { '日付': 20261130, 'コード': 9999, '銘柄名': 'プロ銘柄', '市場・商品区分': 'PRO Market' },
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Sheet1');
  const xls = XLSX.write(book, { type: 'array', bookType: 'biff8' }) as ArrayBuffer;
  const rows = parseJpxListedXls(new Uint8Array(xls));
  assertEquals(rows.map((r) => [r.symbol, r.exchange]), [['7203', 'プライム'], ['130A', 'グロース'], [
    '1306',
    'ETF・ETN',
  ]]);
  assertEquals(rows[0].name, 'トヨタ自動車');
});

Deno.test('errorMessage は PostgrestError のようなオブジェクトも文字列にする', () => {
  assertEquals(errorMessage(new Error('boom')), 'boom');
  assertEquals(
    errorMessage({ code: '42501', message: 'permission denied for table ingest_runs', details: null, hint: null }),
    '[42501] permission denied for table ingest_runs',
  );
  assertEquals(errorMessage({ foo: 1 }), '{"foo":1}');
});
