/**
 * 段階的な押し目の計算（画面とアラート判定ジョブの両方で使う。React に依存しない）。
 */
import type { DailyBar } from './market-data/types';
import type { DipKind, DipLevel, DipStatus } from './types';

/** 押し目の価格を決めるための材料 */
export type DipContext = {
  /** 下落率の基準価格（ユーザーが決めた値、なければ直近52週高値） */
  basePrice: number | null;
  /** 移動平均を使う段のための日足（日付の昇順） */
  bars?: DailyBar[];
};

export type ResolvedDip = DipLevel & {
  /** この段の押し目の価格。材料が足りなければ null */
  targetPrice: number | null;
  /** 現在値が押し目からどれだけ上にあるか（0.05 = あと 5% 下がれば到達、0 以下なら到達） */
  distance: number | null;
  /** 画面に出す状態 */
  displayStatus: DipStatus;
};

export const DipStatusLabel: Record<DipStatus, string> = {
  pending: '未到達',
  reached: '到達',
  bought: '購入済み',
  skipped: 'スキップ',
};

export const DipKindLabel: Record<DipKind, string> = {
  price: '価格',
  drawdown_pct: '基準から下落率',
  moving_average: '移動平均',
};

/** 直近 n 営業日の高値（既定は約52週） */
export function recentHigh(bars: DailyBar[], days = 250): number | null {
  let high: number | null = null;
  for (const bar of bars.slice(-days)) {
    const h = bar.high ?? bar.close;
    if (high == null || h > high) high = h;
  }
  return high;
}

/** 単純移動平均（最後の n 本の終値） */
export function simpleMovingAverage(bars: DailyBar[], days: number): number | null {
  if (days <= 0 || bars.length < days) return null;
  const sum = bars.slice(-days).reduce((acc, bar) => acc + bar.close, 0);
  return sum / days;
}

/** 1段の押し目の価格 */
export function dipTargetPrice(level: Pick<DipLevel, 'kind' | 'value'>, ctx: DipContext): number | null {
  switch (level.kind) {
    case 'price':
      return level.value;
    case 'drawdown_pct':
      return ctx.basePrice != null ? ctx.basePrice * (1 - level.value / 100) : null;
    case 'moving_average':
      return ctx.bars ? simpleMovingAverage(ctx.bars, Math.round(level.value)) : null;
  }
}

/** 現在値と押し目の距離（現在値 / 押し目 − 1） */
export function distanceToTarget(price: number, target: number): number {
  return price / target - 1;
}

/** 段を並べ、押し目の価格・距離・表示用の状態を付ける */
export function resolveDips(levels: DipLevel[], ctx: DipContext, price: number | null): ResolvedDip[] {
  return [...levels]
    .sort((a, b) => a.step - b.step)
    .map((level) => {
      const targetPrice = dipTargetPrice(level, ctx);
      const distance = price != null && targetPrice != null && targetPrice > 0 ? distanceToTarget(price, targetPrice) : null;
      let displayStatus: DipStatus = level.status;
      // 未到達のまま保存されていても、株価が押し目以下なら「到達」と見せる。過去に到達した記録があっても同じ
      if (level.status === 'pending' && ((distance != null && distance <= 0) || level.reachedAt != null)) {
        displayStatus = 'reached';
      }
      return { ...level, targetPrice, distance, displayStatus };
    });
}

/**
 * 一覧に出す「次の押し目」。購入済み・スキップを除いた最初の段。
 * 到達済みで買っていない段があれば、それが次にやること。
 */
export function nextDip(resolved: ResolvedDip[]): ResolvedDip | null {
  return resolved.find((d) => d.displayStatus === 'pending' || d.displayStatus === 'reached') ?? null;
}

export type DipPlanSummary = {
  /** スキップを除いた予定株数の合計 */
  totalShares: number;
  /** スキップを除いた予算合計（購入済みは実際の取得単価、それ以外は押し目の価格で計算） */
  totalCost: number;
  /** 全段を買ったときの平均取得単価 */
  averagePrice: number | null;
  boughtShares: number;
  boughtCost: number;
  /** 購入済みの平均取得単価 */
  boughtAveragePrice: number | null;
  /** 価格が決まらない段（基準価格や日足が足りない）があり、合計が不完全 */
  incomplete: boolean;
};

/** 予算合計と平均取得単価の試算 */
export function summarizePlan(resolved: ResolvedDip[]): DipPlanSummary {
  let totalShares = 0;
  let totalCost = 0;
  let boughtShares = 0;
  let boughtCost = 0;
  let incomplete = false;
  for (const dip of resolved) {
    if (dip.displayStatus === 'skipped' || !dip.shares) continue;
    const unit = dip.displayStatus === 'bought' ? (dip.boughtPrice ?? dip.targetPrice) : dip.targetPrice;
    if (unit == null) {
      incomplete = true;
      continue;
    }
    totalShares += dip.shares;
    totalCost += unit * dip.shares;
    if (dip.displayStatus === 'bought') {
      boughtShares += dip.shares;
      boughtCost += unit * dip.shares;
    }
  }
  return {
    totalShares,
    totalCost,
    averagePrice: totalShares > 0 ? totalCost / totalShares : null,
    boughtShares,
    boughtCost,
    boughtAveragePrice: boughtShares > 0 ? boughtCost / boughtShares : null,
    incomplete,
  };
}

/** 下の段ほど押し目が安くなっていない段の step を返す（設定ミスの注意に使う） */
export function findOrderIssues(resolved: ResolvedDip[]): number[] {
  const issues: number[] = [];
  let prev: number | null = null;
  for (const dip of resolved) {
    if (dip.targetPrice == null) continue;
    if (prev != null && dip.targetPrice >= prev) issues.push(dip.step);
    prev = dip.targetPrice;
  }
  return issues;
}
