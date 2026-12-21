import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chips } from '@/components/chips';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { dipStatus, InstrumentRow } from '@/components/instrument-row';
import { ListRow, ListSection } from '@/components/list';
import { QuickActions } from '@/components/quick-actions';
import { Screen } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { Text } from '@/components/text';
import { useWatchSnapshots, type WatchSnapshot } from '@/hooks/use-market-data';
import type { Watch } from '@/lib/types';
import { sortedLists, unlistedWatches, useWatchState, watchesInList } from '@/lib/watch-store';
import { Spacing, useTheme } from '@/theme';

const ALL = 'all';
const UNLISTED = 'unlisted';
/** 行のスパークラインに使う日数 */
const SparklineDays = 20;

/** ウォッチ（ホーム）: 買い場の近い銘柄の数 → 操作 → 検索 → リストの切り替え → 銘柄 */
export default function WatchScreen() {
  const { colors } = useTheme();
  const state = useWatchState();
  const { snapshots, market } = useWatchSnapshots(state);
  const [selected, setSelected] = useState(ALL);

  const lists = sortedLists(state);
  const unlisted = unlistedWatches(state);
  const listId = selected === ALL || selected === UNLISTED || lists.some((l) => l.id === selected) ? selected : ALL;

  // 「すべて」はリストの順に並べ、2つのリストに入っている銘柄は1回だけ出す
  const allWatches: Watch[] = [];
  const seen = new Set<string>();
  for (const w of [...lists.flatMap((l) => watchesInList(state, l.id)), ...unlisted]) {
    if (!seen.has(w.id)) {
      seen.add(w.id);
      allWatches.push(w);
    }
  }
  const watches = listId === ALL ? allWatches : listId === UNLISTED ? unlisted : watchesInList(state, listId);

  let reached = 0;
  let near = 0;
  for (const w of allWatches) {
    const snap = snapshots[w.id];
    if (!snap?.quote) continue;
    const status = dipStatus(snap.quote.price, snap.next?.targetPrice ?? null);
    if (status === 'reached') reached++;
    else if (status === 'near') near++;
  }

  const sectionTitle =
    listId === ALL ? 'すべての銘柄' : listId === UNLISTED ? 'リスト未分類' : (lists.find((l) => l.id === listId)?.name ?? '');
  const addToCurrent = () =>
    router.push(listId !== ALL && listId !== UNLISTED ? { pathname: '/search', params: { listId } } : '/search');

  return (
    <Screen
      title="ウォッチ"
      actions={
        <IconButton
          label="アラート"
          symbol={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
          onPress={() => router.push('/alerts')}
        />
      }>
      {/* いちばん大きな数字 = 今、買い場の近くにある銘柄の数 */}
      <View style={styles.hero} accessible>
        <Text variant="subheadline" color="fgMuted">
          買い場の近くにある銘柄
        </Text>
        <Text variant="priceHero">{reached + near}</Text>
        <View style={styles.heroMeta}>
          <Text variant="subheadline" style={{ color: colors.dipReached, fontWeight: '600' }}>
            到達 {reached}
          </Text>
          <Text variant="subheadline" color="fgSubtle">
            ・
          </Text>
          <Text variant="subheadline" style={{ color: colors.dipNear, fontWeight: '600' }}>
            接近 {near}
          </Text>
        </View>
      </View>

      <QuickActions
        actions={[
          { id: 'add', label: '銘柄を追加', symbol: { ios: 'plus', android: 'add', web: 'add' }, onPress: addToCurrent },
          {
            id: 'list',
            label: 'リスト編集',
            symbol: { ios: 'rectangle.stack', android: 'stacks', web: 'stacks' },
            onPress: () => router.push('/lists'),
          },
          {
            id: 'alert',
            label: 'アラート',
            symbol: { ios: 'bell.badge', android: 'notification_add', web: 'notification_add' },
            onPress: () => router.push('/alerts'),
          },
        ]}
      />

      <SearchField placeholder="銘柄名・コードで追加" onPress={addToCurrent} />

      {allWatches.length === 0 && lists.length === 0 ? (
        <EmptyState
          symbol={{ ios: 'star', android: 'star', web: 'star' }}
          title="ウォッチ中の銘柄はありません"
          message="「銘柄を追加」から、買いたい銘柄を登録しましょう。"
        />
      ) : (
        <View style={styles.lists}>
          <Chips
            items={[
              { id: ALL, label: 'すべて' },
              ...lists.map((l) => ({ id: l.id, label: l.name })),
              ...(unlisted.length > 0 ? [{ id: UNLISTED, label: '未分類' }] : []),
            ]}
            selectedId={listId}
            onSelect={setSelected}
          />
          <ListSection
            title={sectionTitle}
            footer={market.error ? `株価を読み込めませんでした: ${market.error}` : '株価はサンプル（モック）です。'}>
            {watches.length === 0 ? <ListRow title="銘柄を追加" detail="＋" onPress={addToCurrent} /> : null}
            {watches.map((w) => {
              const snap = snapshots[w.id];
              return snap ? <WatchRow key={w.id} snap={snap} /> : null;
            })}
          </ListSection>
        </View>
      )}
    </Screen>
  );
}

function WatchRow({ snap }: { snap: WatchSnapshot }) {
  const { instrument, quote, next, watch, bars } = snap;
  const open = () => router.push({ pathname: '/watch/[id]', params: { id: watch.id } });
  if (!quote) return <ListRow title={instrument.name} detail="読み込み中…" onPress={open} />;
  return (
    <InstrumentRow
      instrument={instrument}
      quote={quote}
      series={bars.slice(-SparklineDays).map((b) => b.close)}
      nextDip={next?.targetPrice ?? null}
      nextDipStep={next?.step ?? null}
      onPress={open}
    />
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: Spacing.lg, gap: Spacing.xxs },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  lists: { gap: Spacing.md },
});
