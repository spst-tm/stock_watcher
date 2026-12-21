import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { PillButton } from '@/components/form';
import { InstrumentRow } from '@/components/instrument-row';
import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { useWatchSnapshots, type WatchSnapshot } from '@/hooks/use-market-data';
import type { Watch } from '@/lib/types';
import { sortedLists, unlistedWatches, useWatchState, watchesInList } from '@/lib/watch-store';
import { Spacing } from '@/theme';

/** ウォッチ: リストごとに銘柄と「次の押し目まで」を並べる */
export default function WatchScreen() {
  const state = useWatchState();
  const { snapshots, market } = useWatchSnapshots(state);
  const lists = sortedLists(state);
  const unlisted = unlistedWatches(state);

  const renderRows = (watches: Watch[]) =>
    watches.map((watch) => {
      const snap = snapshots[watch.id];
      return snap ? <WatchRow key={watch.id} snap={snap} /> : null;
    });

  return (
    <Screen title="ウォッチ" subtitle={market.error ? `株価を読み込めませんでした: ${market.error}` : 'サンプルの株価を表示しています'}>
      <View style={styles.actions}>
        <PillButton title="＋ 銘柄を追加" variant="filled" onPress={() => router.push('/search')} />
        <PillButton title="リストを編集" onPress={() => router.push('/lists')} />
      </View>

      {lists.length === 0 && unlisted.length === 0 ? (
        <EmptyState
          symbol={{ ios: 'star', android: 'star', web: 'star' }}
          title="ウォッチ中の銘柄はありません"
          message="「銘柄を追加」から、買いたい銘柄を登録しましょう。"
        />
      ) : null}

      {lists.map((list) => {
        const watches = watchesInList(state, list.id);
        return (
          <ListSection key={list.id} header={`${list.name}（${watches.length}）`}>
            {watches.length > 0 ? (
              renderRows(watches)
            ) : (
              <ListRow
                title="銘柄を追加"
                detail="＋"
                onPress={() => router.push({ pathname: '/search', params: { listId: list.id } })}
              />
            )}
          </ListSection>
        );
      })}

      {unlisted.length > 0 ? (
        <ListSection header="リスト未分類" footer="銘柄の詳細から、入れるリストを選べます。">
          {renderRows(unlisted)}
        </ListSection>
      ) : null}
    </Screen>
  );
}

function WatchRow({ snap }: { snap: WatchSnapshot }) {
  const { instrument, quote, next, watch } = snap;
  const open = () => router.push({ pathname: '/watch/[id]', params: { id: watch.id } });
  if (!quote) {
    return <ListRow title={instrument.name} detail="読み込み中…" onPress={open} />;
  }
  return (
    <InstrumentRow
      instrument={instrument}
      quote={quote}
      nextDip={next?.targetPrice ?? null}
      nextDipStep={next?.step ?? null}
      onPress={open}
    />
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: -Spacing.md },
});
