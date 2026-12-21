import { useEffect } from 'react';

import { DipNearThreshold } from '@/components/instrument-row';
import type { WatchSnapshot } from '@/hooks/use-market-data';
import { buildWidgetSnapshot } from '@/lib/widget/snapshot';
import { writeWidgetSnapshot } from '@/lib/widget/sync';

/**
 * ウォッチ中の銘柄をウィジェット（iPhone のホーム画面・Mac）に渡す。
 * 株価を読み終えたときと、銘柄や押し目が変わったときに書き出す。
 */
export function useWidgetSync(snapshots: Record<string, WatchSnapshot>, loading: boolean): void {
  useEffect(() => {
    if (loading) return;
    const sources = Object.values(snapshots).map((s) => ({
      watchId: s.watch.id,
      instrument: s.instrument,
      quote: s.quote,
      next: s.next ? { step: s.next.step, targetPrice: s.next.targetPrice } : null,
    }));
    writeWidgetSnapshot(buildWidgetSnapshot(sources, { nearThreshold: DipNearThreshold }));
  }, [snapshots, loading]);
}
