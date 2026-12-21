/**
 * 押し目到達・接近・急落の判定と、同じ条件で何度も鳴らさないための間引き。
 * アプリ内のアラート一覧と、引け後の判定ジョブ（Issue #4）の両方で使う。React に依存しない。
 */
import type { ResolvedDip } from './dips';
import type { AlertKind, Quote } from './types';

export type AlertRules = {
  /** 押し目まであと何 % で「接近」とするか（0.03 = 3%） */
  nearThreshold: number;
  /** 前日比がこれ以下なら「急落」（-0.05 = −5%） */
  sharpDropRate: number;
  /** 同じ段の「接近」を再び知らせるまでの日数 */
  nearCooldownDays: number;
  /** 同じ銘柄の「急落」を再び知らせるまでの時間 */
  sharpDropCooldownHours: number;
};

export const DefaultAlertRules: AlertRules = {
  nearThreshold: 0.03,
  sharpDropRate: -0.05,
  nearCooldownDays: 7,
  sharpDropCooldownHours: 20,
};

export type AlertCandidate = {
  kind: AlertKind;
  watchId: string;
  dipLevelId: string | null;
  step: number | null;
  price: number;
  targetPrice: number | null;
  /** 到達・接近は押し目までの距離、急落は前日比 */
  rate: number;
};

/** すでに出したアラート（Supabase の alert_events と同じ情報） */
export type PastAlert = {
  kind: AlertKind;
  watchId: string;
  dipLevelId: string | null;
  triggeredAt: string;
};

/** 1銘柄ぶんの判定。間引きはしない */
export function evaluateWatchAlerts(
  input: { watchId: string; dips: ResolvedDip[]; quote: Quote },
  rules: AlertRules = DefaultAlertRules,
): AlertCandidate[] {
  const { watchId, dips, quote } = input;
  const out: AlertCandidate[] = [];
  for (const dip of dips) {
    // 購入済み・スキップの段は知らせない
    if (dip.status !== 'pending' || dip.targetPrice == null) continue;
    const distance = quote.price / dip.targetPrice - 1;
    if (distance <= 0) {
      out.push({ kind: 'dip_reached', watchId, dipLevelId: dip.id, step: dip.step, price: quote.price, targetPrice: dip.targetPrice, rate: distance });
    } else if (distance <= rules.nearThreshold) {
      out.push({ kind: 'dip_near', watchId, dipLevelId: dip.id, step: dip.step, price: quote.price, targetPrice: dip.targetPrice, rate: distance });
    }
  }
  if (quote.changeRate <= rules.sharpDropRate) {
    out.push({ kind: 'sharp_drop', watchId, dipLevelId: null, step: null, price: quote.price, targetPrice: null, rate: quote.changeRate });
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
            (p.kind === 'dip_reached' || (p.kind === 'dip_near' && within(p.triggeredAt, rules.nearCooldownDays * 24 * HOUR))),
        );
      case 'sharp_drop':
        return !past.some(
          (p) => p.kind === 'sharp_drop' && p.watchId === c.watchId && within(p.triggeredAt, rules.sharpDropCooldownHours * HOUR),
        );
    }
  });
}

export const AlertKindLabel: Record<AlertKind, string> = {
  dip_reached: '押し目に到達',
  dip_near: '押し目に接近',
  sharp_drop: '急落',
};
