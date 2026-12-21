/**
 * 押し目到達・接近・急落の判定（Edge Functions 用）。
 *
 * アプリの src/lib/dips.ts と src/lib/alerts.ts と同じ規則。Edge Functions は src/ を読めないので写しを置き、
 * 食い違いはアプリ側のテスト（src/lib/alerts.parity.test.ts）で見つける。このファイルは何も import しない。
 */

export type AlertKind = 'dip_reached' | 'dip_near' | 'sharp_drop';
export type DipKind = 'price' | 'drawdown_pct' | 'moving_average';

export type AlertRules = {
  nearThreshold: number;
  sharpDropRate: number;
  nearCooldownDays: number;
  sharpDropCooldownHours: number;
};

export const DefaultAlertRules: AlertRules = {
  nearThreshold: 0.03,
  sharpDropRate: -0.05,
  nearCooldownDays: 7,
  sharpDropCooldownHours: 20,
};

export type Bar = { date: string; high: number | null; close: number };

export type DipInput = {
  id: string;
  step: number;
  kind: DipKind;
  value: number;
  status: 'pending' | 'bought' | 'skipped';
};

export type QuoteInput = { price: number; changeRate: number };

export type AlertCandidate = {
  kind: AlertKind;
  watchId: string;
  dipLevelId: string | null;
  step: number | null;
  price: number;
  targetPrice: number | null;
  rate: number;
};

export type PastAlert = {
  kind: AlertKind;
  watchId: string;
  dipLevelId: string | null;
  triggeredAt: string;
};

/** 直近 n 営業日の高値（既定は約52週）。bars は日付の昇順 */
export function recentHigh(bars: Bar[], days = 250): number | null {
  let high: number | null = null;
  for (const bar of bars.slice(-days)) {
    const h = bar.high ?? bar.close;
    if (high == null || h > high) high = h;
  }
  return high;
}

export function simpleMovingAverage(bars: Bar[], days: number): number | null {
  if (days <= 0 || bars.length < days) return null;
  return bars.slice(-days).reduce((acc, bar) => acc + bar.close, 0) / days;
}

/** 押し目の段の呼び名（アプリの dipStepName と同じ） */
export function dipStepName(step: number | null): string {
  return step == null ? '押し目' : `Depth Lv.${step}`;
}

/** 下落率の押し目の基準（アプリの BaseRef と同じ） */
export type BaseRef = 'high_1y' | 'high_6m' | 'high_3y' | 'sma_200';

/** 基準を出すのに使う営業日数（アプリの BaseRefDays と同じ） */
export const BaseRefDays: Record<BaseRef, number> = { high_1y: 250, high_6m: 125, high_3y: 750, sma_200: 200 };

/** 日足から基準価格を出す */
export function referencePrice(ref: BaseRef, bars: Bar[]): number | null {
  if (ref === 'sma_200') return simpleMovingAverage(bars, BaseRefDays.sma_200);
  return recentHigh(bars, BaseRefDays[ref]);
}

/** 1段の押し目の価格。basePrice が null なら baseRef（既定は直近1年の高値） */
export function dipTargetPrice(
  dip: Pick<DipInput, 'kind' | 'value'>,
  basePrice: number | null,
  bars: Bar[],
  baseRef: BaseRef = 'high_1y',
): number | null {
  switch (dip.kind) {
    case 'price':
      return dip.value;
    case 'drawdown_pct': {
      const base = basePrice ?? referencePrice(baseRef, bars);
      return base != null ? base * (1 - dip.value / 100) : null;
    }
    case 'moving_average':
      return simpleMovingAverage(bars, Math.round(dip.value));
  }
}

/** 1銘柄ぶんの判定。間引きはしない */
export function evaluateWatchAlerts(
  input: {
    watchId: string;
    basePrice: number | null;
    baseRef?: BaseRef;
    dips: DipInput[];
    bars: Bar[];
    quote: QuoteInput;
  },
  rules: AlertRules = DefaultAlertRules,
): AlertCandidate[] {
  const { watchId, basePrice, baseRef = 'high_1y', dips, bars, quote } = input;
  const out: AlertCandidate[] = [];
  for (const dip of [...dips].sort((a, b) => a.step - b.step)) {
    if (dip.status !== 'pending') continue;
    const targetPrice = dipTargetPrice(dip, basePrice, bars, baseRef);
    if (targetPrice == null || targetPrice <= 0) continue;
    const distance = quote.price / targetPrice - 1;
    const base = { watchId, dipLevelId: dip.id, step: dip.step, price: quote.price, targetPrice, rate: distance };
    if (distance <= 0) out.push({ kind: 'dip_reached', ...base });
    else if (distance <= rules.nearThreshold) out.push({ kind: 'dip_near', ...base });
  }
  if (quote.changeRate <= rules.sharpDropRate) {
    out.push({
      kind: 'sharp_drop',
      watchId,
      dipLevelId: null,
      step: null,
      price: quote.price,
      targetPrice: null,
      rate: quote.changeRate,
    });
  }
  return out;
}

const HOUR = 60 * 60 * 1000;

/**
 * 同じ条件で何度も鳴らさない。
 * - 到達: 同じ段で一度だけ
 * - 接近: 同じ段で到達済みなら出さない。接近は nearCooldownDays に一度まで
 * - 急落: 同じ銘柄で sharpDropCooldownHours に一度まで
 */
export function dedupeAlerts(
  candidates: AlertCandidate[],
  past: PastAlert[],
  now: Date,
  rules: AlertRules = DefaultAlertRules,
): AlertCandidate[] {
  const within = (iso: string, ms: number) => now.getTime() - new Date(iso).getTime() < ms;
  return candidates.filter((c) => {
    switch (c.kind) {
      case 'dip_reached':
        return !past.some((p) => p.kind === 'dip_reached' && p.dipLevelId === c.dipLevelId);
      case 'dip_near':
        return !past.some(
          (p) =>
            p.dipLevelId === c.dipLevelId &&
            (p.kind === 'dip_reached' ||
              (p.kind === 'dip_near' && within(p.triggeredAt, rules.nearCooldownDays * 24 * HOUR))),
        );
      case 'sharp_drop':
        return !past.some(
          (p) =>
            p.kind === 'sharp_drop' && p.watchId === c.watchId &&
            within(p.triggeredAt, rules.sharpDropCooldownHours * HOUR),
        );
    }
  });
}

// ---------------------------------------------------------------------------
// 通知の文面
// ---------------------------------------------------------------------------

export type Currency = 'JPY' | 'USD';

const priceFormatters: Record<Currency, Intl.NumberFormat> = {
  JPY: new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY', maximumFractionDigits: 1 }),
  USD: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
};

export function formatPrice(value: number, currency: Currency): string {
  return priceFormatters[currency].format(value).replace('￥', '¥');
}

export function formatRate(rate: number): string {
  const sign = rate > 0 ? '+' : rate < 0 ? '−' : '';
  return `${sign}${Math.abs(rate * 100).toFixed(2)}%`;
}

export type PushPayload = {
  title: string;
  body: string;
  /** アプリ内の行き先（ベース URL からの相対パス。例: watch/<id>） */
  path: string;
  /** 同じ tag の通知は上書きされる */
  tag: string;
};

/** 1件のアラートの通知 */
export function alertMessage(
  alert: AlertCandidate,
  instrument: { name: string; currency: Currency },
): PushPayload {
  const price = formatPrice(alert.price, instrument.currency);
  const tag = `${alert.kind}:${alert.dipLevelId ?? alert.watchId}`;
  const path = `watch/${alert.watchId}`;
  switch (alert.kind) {
    case 'dip_reached':
      return {
        title: `${instrument.name}が押し目に到達`,
        body: `${dipStepName(alert.step)} ${
          formatPrice(alert.targetPrice!, instrument.currency)
        } を下回りました（終値 ${price}）`,
        path,
        tag,
      };
    case 'dip_near':
      return {
        title: `${instrument.name}が押し目に接近`,
        body: `${dipStepName(alert.step)} ${formatPrice(alert.targetPrice!, instrument.currency)} まであと ${
          (alert.rate * 100).toFixed(1)
        }%（終値 ${price}）`,
        path,
        tag,
      };
    case 'sharp_drop':
      return {
        title: `${instrument.name}が急落`,
        body: `前日比 ${formatRate(alert.rate)}（終値 ${price}）`,
        path,
        tag,
      };
  }
}

/** 1人に送る通知。多いときは1通にまとめる */
export function buildUserPushes(
  items: { alert: AlertCandidate; instrument: { name: string; currency: Currency } }[],
  max = 3,
): PushPayload[] {
  if (items.length <= max) return items.map((i) => alertMessage(i.alert, i.instrument));
  const order: Record<AlertKind, number> = { dip_reached: 0, sharp_drop: 1, dip_near: 2 };
  const sorted = [...items].sort((a, b) => order[a.alert.kind] - order[b.alert.kind]);
  const count = (k: AlertKind) => items.filter((i) => i.alert.kind === k).length;
  const parts = [
    count('dip_reached') ? `到達 ${count('dip_reached')}` : null,
    count('dip_near') ? `接近 ${count('dip_near')}` : null,
    count('sharp_drop') ? `急落 ${count('sharp_drop')}` : null,
  ].filter(Boolean);
  const names = [...new Set(sorted.map((i) => i.instrument.name))];
  return [{
    title: `アラートが ${items.length} 件あります（${parts.join('・')}）`,
    body: names.slice(0, 4).join('、') + (names.length > 4 ? ` ほか ${names.length - 4} 銘柄` : ''),
    path: 'alerts',
    tag: 'alerts-summary',
  }];
}
