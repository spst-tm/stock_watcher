import { MockMarketDataProvider } from './mock';
import type { MarketDataProvider } from './types';

export type { DailyBar, MarketDataProvider, NewsItem, NewsProvider } from './types';

let provider: MarketDataProvider = new MockMarketDataProvider();
let version = 0;
const listeners = new Set<() => void>();

/**
 * アプリが使う株価データの実装。
 * ログイン前はモック、ログインしたら Supabase 実装（src/lib/auth.ts が切り替える）。
 */
export function getMarketDataProvider(): MarketDataProvider {
  return provider;
}

/** 実装を差し替える（ログイン・ログアウト、テスト） */
export function setMarketDataProvider(next: MarketDataProvider): void {
  if (next === provider) return;
  provider = next;
  version++;
  listeners.forEach((l) => l());
}

/** 同じ実装のまま読み直させる（手動更新のあと） */
export function reloadMarketData(): void {
  version++;
  listeners.forEach((l) => l());
}

/** 実装が変わるたびに増える番号（読み直しのきっかけに使う） */
export function getMarketDataVersion(): number {
  return version;
}

export function subscribeMarketData(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isMockProvider(): boolean {
  return provider instanceof MockMarketDataProvider;
}
