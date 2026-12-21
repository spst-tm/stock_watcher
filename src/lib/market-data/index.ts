import { MockMarketDataProvider } from './mock';
import type { MarketDataProvider } from './types';

export type { DailyBar, MarketDataProvider, NewsItem, NewsProvider } from './types';

let provider: MarketDataProvider | null = null;

/**
 * アプリが使う株価データの実装を返す。
 * TODO(データ担当とつなぐ): Supabase が設定されていれば Supabase 実装に差し替える。
 */
export function getMarketDataProvider(): MarketDataProvider {
  provider ??= new MockMarketDataProvider();
  return provider;
}

/** テストや Storybook で実装を差し替える */
export function setMarketDataProvider(next: MarketDataProvider): void {
  provider = next;
}
