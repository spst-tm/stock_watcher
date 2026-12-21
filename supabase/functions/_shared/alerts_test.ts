import { assertEquals, assertMatch } from '@std/assert';
import * as webpush from '@negrel/webpush';
import {
  alertMessage,
  type Bar,
  buildUserPushes,
  dedupeAlerts,
  dipTargetPrice,
  evaluateWatchAlerts,
} from './alerts.ts';

const bars = (closes: number[]): Bar[] =>
  closes.map((close, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, high: close, close }));

Deno.test('押し目の価格: 下落率は基準価格がなければ直近高値から', () => {
  const b = bars([100, 120, 110]);
  assertEquals(dipTargetPrice({ kind: 'drawdown_pct', value: 10 }, null, b), 108);
  assertEquals(dipTargetPrice({ kind: 'drawdown_pct', value: 10 }, 200, b), 180);
  assertEquals(dipTargetPrice({ kind: 'moving_average', value: 3 }, null, b), 110);
  assertEquals(dipTargetPrice({ kind: 'moving_average', value: 5 }, null, b), null);
});

Deno.test('判定: 到達・接近・急落', () => {
  const out = evaluateWatchAlerts({
    watchId: 'w',
    basePrice: null,
    bars: bars([100, 100]),
    quote: { price: 94, changeRate: -0.06 },
    dips: [
      { id: 'd1', step: 1, kind: 'price', value: 95, status: 'pending' },
      { id: 'd2', step: 2, kind: 'price', value: 92, status: 'pending' },
      { id: 'd3', step: 3, kind: 'price', value: 90, status: 'pending' },
      { id: 'd0', step: 4, kind: 'price', value: 99, status: 'bought' },
    ],
  });
  assertEquals(out.map((a) => `${a.kind}:${a.dipLevelId}`), ['dip_reached:d1', 'dip_near:d2', 'sharp_drop:null']);
});

Deno.test('間引き: 到達は一度だけ、急落は20時間に一度', () => {
  const now = new Date('2026-01-10T09:00:00Z');
  const candidates = evaluateWatchAlerts({
    watchId: 'w',
    basePrice: null,
    bars: [],
    quote: { price: 90, changeRate: -0.1 },
    dips: [{ id: 'd1', step: 1, kind: 'price', value: 95, status: 'pending' }],
  });
  const kept = dedupeAlerts(candidates, [
    { kind: 'dip_reached', watchId: 'w', dipLevelId: 'd1', triggeredAt: '2025-12-01T00:00:00Z' },
    { kind: 'sharp_drop', watchId: 'w', dipLevelId: null, triggeredAt: '2026-01-09T08:00:00Z' },
  ], now);
  assertEquals(kept.map((k) => k.kind), ['sharp_drop']);
});

Deno.test('通知の文面', () => {
  const msg = alertMessage(
    { kind: 'dip_reached', watchId: 'w1', dipLevelId: 'd1', step: 2, price: 2790, targetPrice: 2800, rate: -0.0036 },
    { name: 'トヨタ自動車', currency: 'JPY' },
  );
  assertEquals(msg.title, 'トヨタ自動車が押し目に到達');
  assertEquals(msg.body, 'Depth Lv.2 ¥2,800 を下回りました（終値 ¥2,790）');
  assertEquals(msg.path, 'watch/w1');

  const drop = alertMessage(
    { kind: 'sharp_drop', watchId: 'w2', dipLevelId: null, step: null, price: 180.5, targetPrice: null, rate: -0.0612 },
    { name: 'Apple', currency: 'USD' },
  );
  assertEquals(drop.body, '前日比 −6.12%（終値 $180.50）');
});

Deno.test('4件以上は1通にまとめる', () => {
  const item = (kind: 'dip_reached' | 'dip_near', name: string) => ({
    alert: { kind, watchId: name, dipLevelId: name, step: 1, price: 1, targetPrice: 1, rate: 0 },
    instrument: { name, currency: 'JPY' as const },
  });
  const pushes = buildUserPushes([
    item('dip_near', 'A'),
    item('dip_reached', 'B'),
    item('dip_near', 'C'),
    item('dip_near', 'D'),
  ]);
  assertEquals(pushes.length, 1);
  assertEquals(pushes[0].title, 'アラートが 4 件あります（到達 1・接近 3）');
  assertEquals(pushes[0].body, 'B、A、C、D');
});

Deno.test('Web Push: VAPID で署名し、暗号化した本文を送る', async () => {
  const vapid = await webpush.generateVapidKeys({ extractable: true });
  const server = await webpush.ApplicationServer.new({ contactInformation: 'https://example.com/', vapidKeys: vapid });
  // ブラウザ側の鍵
  const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
  const b64url = (b: Uint8Array) =>
    btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const auth = crypto.getRandomValues(new Uint8Array(16));

  const realFetch = globalThis.fetch;
  let seen: Request | null = null;
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    seen = new Request(input, init);
    return Promise.resolve(new Response(null, { status: 201 }));
  };
  try {
    await server
      .subscribe({ endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: b64url(p256dh), auth: b64url(auth) } })
      .pushTextMessage(JSON.stringify({ title: 't' }), { urgency: webpush.Urgency.High, ttl: 60 });
  } finally {
    globalThis.fetch = realFetch;
  }
  const req = seen as Request | null;
  assertEquals(req?.headers.get('Content-Encoding'), 'aes128gcm');
  assertMatch(req?.headers.get('Authorization') ?? '', /^vapid t=.+, k=.+$/);
  assertEquals(req?.headers.get('TTL'), '60');
});
