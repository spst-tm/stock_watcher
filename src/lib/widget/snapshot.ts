/**
 * ホーム画面・Mac のウィジェットに渡すデータ（React に依存しない）。
 *
 * ウィジェット（targets/widget, SwiftUI）は自分では株価を取りに行かず、アプリが最後に描いた内容を出す。
 * 通貨・率の整形はアプリと同じ見た目にするため、ここで文字列にしてから渡す。
 * 形を変えたら `WidgetSnapshotVersion` を上げ、targets/widget/Snapshot.swift もそろえる。
 */
import { dipStepName } from '../dips';
import { formatChangeRate, formatPrice } from '../format';
import type { Instrument, Market, Quote } from '../types';

export const WidgetSnapshotVersion = 1;
/** App Group（app.json の ios.entitlements と targets/widget/expo-target.config.js と同じ） */
export const WidgetAppGroup = 'group.com.spsttm.stockwatcher';
/** App Group の UserDefaults のキー */
export const WidgetSnapshotKey = 'watch-widget';
/** いちばん大きいウィジェットに入る行数 */
export const WidgetMaxItems = 8;

export type WidgetDipStatus = 'reached' | 'near' | 'far' | 'unset';

export type WidgetItem = {
  /** watch.id（タップで stockwatcher://watch/<id> を開く） */
  id: string;
  symbol: string;
  name: string;
  market: Market;
  price: string;
  change: string;
  /** 前日比の向き（色に使う） */
  direction: 'up' | 'down' | 'flat';
  status: WidgetDipStatus;
  /** 例: 「Depth Lv.2 ¥2,500」。押し目を決めていなければ null */
  nextDip: string | null;
  /** 例: 「あと 2.40%」「到達」。押し目を決めていなければ null */
  distance: string | null;
};

export type WidgetSnapshot = {
  version: number;
  /** ISO 8601。ウィジェットに「何分前の内容か」を出す */
  updatedAt: string;
  reached: number;
  near: number;
  total: number;
  items: WidgetItem[];
};

/** 1銘柄ぶんの材料（画面の WatchSnapshot から必要なところだけ） */
export type WidgetSource = {
  watchId: string;
  instrument: Instrument;
  quote: Quote | null;
  next: { step: number; targetPrice: number | null } | null;
};

function statusOf(price: number, target: number | null, nearThreshold: number): WidgetDipStatus {
  if (target == null || target <= 0) return 'unset';
  const distance = price / target - 1;
  if (distance <= 0) return 'reached';
  if (distance <= nearThreshold) return 'near';
  return 'far';
}

const StatusOrder: Record<WidgetDipStatus, number> = { reached: 0, near: 1, far: 2, unset: 3 };

/**
 * ウィジェット用のデータを作る。並びは「到達 → 接近 → 遠い順に近いもの → 押し目なし」。
 * 株価をまだ読めていない銘柄は出さない（数には入れない）。
 */
export function buildWidgetSnapshot(
  sources: WidgetSource[],
  { nearThreshold, now = new Date() }: { nearThreshold: number; now?: Date },
): WidgetSnapshot {
  const rows = sources
    .filter((s): s is WidgetSource & { quote: Quote } => s.quote != null)
    .map((s) => {
      const { instrument, quote, next } = s;
      const target = next?.targetPrice ?? null;
      const status = statusOf(quote.price, target, nearThreshold);
      const distance = target != null && target > 0 ? quote.price / target - 1 : null;
      const item: WidgetItem = {
        id: s.watchId,
        symbol: instrument.symbol,
        name: instrument.name,
        market: instrument.market,
        price: formatPrice(quote.price, instrument.currency),
        change: formatChangeRate(quote.changeRate),
        direction: quote.changeRate > 0 ? 'up' : quote.changeRate < 0 ? 'down' : 'flat',
        status,
        nextDip: next && target != null ? `${dipStepName(next.step)} ${formatPrice(target, instrument.currency)}` : null,
        distance:
          distance == null ? null : distance <= 0 ? '到達' : `あと ${formatChangeRate(distance, { signed: false })}`,
      };
      return { item, distance };
    });

  rows.sort(
    (a, b) =>
      StatusOrder[a.item.status] - StatusOrder[b.item.status] ||
      (a.distance ?? Infinity) - (b.distance ?? Infinity) ||
      a.item.symbol.localeCompare(b.item.symbol),
  );

  return {
    version: WidgetSnapshotVersion,
    updatedAt: now.toISOString(),
    reached: rows.filter((r) => r.item.status === 'reached').length,
    near: rows.filter((r) => r.item.status === 'near').length,
    total: rows.length,
    items: rows.slice(0, WidgetMaxItems).map((r) => r.item),
  };
}
