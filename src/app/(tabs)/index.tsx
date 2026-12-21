import { router } from 'expo-router';
import { Bell, Layers, Plus, RefreshCw, SlidersHorizontal, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chips } from '@/components/chips';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { dipStatus } from '@/components/instrument-row';
import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { WatchListRow } from '@/components/watch-list-row';
import { useWatchSnapshots } from '@/hooks/use-market-data';
import { useWidgetSync } from '@/hooks/use-widget-sync';
import { categoryOf } from '@/lib/categories';
import { isMockProvider } from '@/lib/market-data';
import { useFundamentalsRefresh } from '@/lib/refresh-fundamentals';
import { filterByDepth, sortWatches, WatchSortLabel, WatchSorts, type DepthFilter, type WatchSort } from '@/lib/sort';
import { currentDepth } from '@/lib/dips';
import type { ListCategory, Watch, Watchlist } from '@/lib/types';
import {
  DefaultDipDrawdowns,
  listIdsOfWatch,
  sortedLists,
  unlistedWatches,
  useWatchState,
  watchesInList,
} from '@/lib/watch-store';
import { dipStepColor, ListColors, PressedOpacity, Size, Space, useTheme } from '@/theme';

const ALL = 'all';
const UNLISTED = 'unlisted';

/** ウォッチ（ホーム）: 買い場の近い銘柄の数 → 操作 → 検索 → リストの切り替え → 銘柄 */
export default function WatchScreen() {
  const { colors } = useTheme();
  const state = useWatchState();
  const { snapshots, market } = useWatchSnapshots(state);
  // iPhone のホーム画面・Mac のウィジェットにも同じ内容を渡す
  useWidgetSync(snapshots, market.loading);
  const [selected, setSelected] = useState(ALL);
  const [sort, setSort] = useState<WatchSort>('default');
  const [depthFilter, setDepthFilter] = useState<DepthFilter>('all');
  const [showSort, setShowSort] = useState(false);
  const refresh = useFundamentalsRefresh();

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
  const listed = listId === ALL ? allWatches : listId === UNLISTED ? unlisted : watchesInList(state, listId);
  const depthOf = (w: Watch): number | null => {
    const snap = snapshots[w.id];
    return snap ? (currentDepth(snap.dips, snap.quote?.price ?? null).current?.step ?? null) : null;
  };
  const watches = sortWatches(filterByDepth(listed, depthFilter, depthOf), sort, (w) => {
    const snap = snapshots[w.id];
    return {
      price: snap?.quote?.price ?? null,
      nextTarget: snap?.next?.targetPrice ?? null,
      changeRate: snap?.quote?.changeRate ?? null,
      depth: depthOf(w),
    };
  });
  const maxSteps = Math.max(DefaultDipDrawdowns.length, ...listed.map((w) => snapshots[w.id]?.dips.length ?? 0));
  const filtering = sort !== 'default' || depthFilter !== 'all';
  const sortSummary = [
    sort !== 'default' ? WatchSortLabel[sort] : null,
    depthFilter === 'reached' ? '到達のみ' : typeof depthFilter === 'number' ? `Lv.${depthFilter}` : null,
  ]
    .filter(Boolean)
    .join('・');

  let reached = 0;
  let near = 0;
  for (const w of allWatches) {
    const snap = snapshots[w.id];
    if (!snap?.quote) continue;
    const status = dipStatus(snap.quote.price, snap.next?.targetPrice ?? null);
    if (status === 'reached') reached++;
    else if (status === 'near') near++;
  }

  const selectedList = lists.find((l) => l.id === listId) ?? null;
  const listCategory = selectedList ? categoryOf(selectedList) : null;
  const listById = new Map(lists.map((l) => [l.id, l]));
  // 「すべて」では、銘柄が入っている最初のリストのカテゴリで指標を出す
  const firstListOf = (w: Watch): Watchlist | null =>
    listIdsOfWatch(state, w.id)
      .map((id) => listById.get(id))
      .filter((l) => l != null)
      .sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null;
  const categoryForWatch = (w: Watch): ListCategory | null => {
    if (selectedList) return listCategory;
    const first = firstListOf(w);
    return first ? categoryOf(first) : null;
  };
  const colorOf = (list: Watchlist | null) => (list?.color ? ListColors[list.color] : null);

  const sectionTitle =
    listId === ALL ? 'すべての銘柄' : listId === UNLISTED ? 'リスト未分類' : (lists.find((l) => l.id === listId)?.name ?? '');
  const addToCurrent = () =>
    router.push(listId !== ALL && listId !== UNLISTED ? { pathname: '/search', params: { listId } } : '/search');

  return (
    <Screen
      title="ウォッチ"
      leading={
        <>
          <IconButton
            label={refresh.busy ? '指標を更新中' : refresh.wait > 0 ? `指標の更新はあと${refresh.wait}秒で押せます` : '指標を更新'}
            icon={RefreshCw}
            disabled={refresh.busy || refresh.wait > 0}
            onPress={() => void refresh.run()}
          />
          <IconButton label="リスト編集" icon={Layers} onPress={() => router.push('/lists')} />
        </>
      }
      actions={
        <>
          <IconButton label="アラート" icon={Bell} onPress={() => router.push('/alerts')} />
          <IconButton label="銘柄を追加" icon={Plus} onPress={addToCurrent} />
        </>
      }>
      {refresh.message ? (
        <Text variant="caption" color="fgMuted" style={styles.refreshMessage} accessibilityLiveRegion="polite">
          {refresh.message}
          {!refresh.busy && refresh.wait > 0 ? `（次は${refresh.wait}秒後）` : ''}
        </Text>
      ) : null}
      {/* .sp-balance: いちばん大事な数字 = 今、買い場の近くにある銘柄の数 */}
      <View style={styles.balance} accessible>
        <Text variant="caption" color="fgMuted">
          買い場の近くにある銘柄
        </Text>
        <Text variant="priceHero">{reached + near}</Text>
        <View style={styles.balanceMeta}>
          <Text variant="change" style={{ color: colors.dipReached }}>
            到達 {reached}
          </Text>
          <Text variant="change" color="fgMuted">
            ・
          </Text>
          <Text variant="change" style={{ color: colors.dipNear }}>
            接近 {near}
          </Text>
        </View>
      </View>

      {allWatches.length === 0 && lists.length === 0 ? (
        <EmptyState
          icon={Star}
          title="ウォッチ中の銘柄はまだありません"
          message="「銘柄を追加」から、買いたい銘柄を登録しましょう。"
        />
      ) : (
        <View style={styles.lists}>
          <Chips
            items={[
              { id: ALL, label: 'すべて' },
              ...lists.map((l) => ({ id: l.id, label: l.name, color: colorOf(l) })),
              ...(unlisted.length > 0 ? [{ id: UNLISTED, label: '未分類' }] : []),
            ]}
            selectedId={listId}
            onSelect={setSelected}
          />
          {showSort ? (
            <View style={styles.sortPanel}>
              <View style={styles.sortRow}>
                <Text variant="caption" color="fgMuted" style={styles.sortLabel}>
                  並び替え
                </Text>
                <View style={styles.sortChips}>
                  <Chips
                    items={WatchSorts.map((s) => ({ id: s, label: WatchSortLabel[s] }))}
                    selectedId={sort}
                    onSelect={(id) => setSort(id as WatchSort)}
                  />
                </View>
              </View>
              <View style={styles.sortRow}>
                <Text variant="caption" color="fgMuted" style={styles.sortLabel}>
                  Depth
                </Text>
                <View style={styles.sortChips}>
                  <Chips
                    items={[
                      { id: 'all', label: 'すべて' },
                      { id: 'reached', label: '到達のみ' },
                      ...Array.from({ length: maxSteps }, (_, i) => ({
                        id: String(i + 1),
                        label: `Lv.${i + 1}`,
                        color: dipStepColor(i + 1),
                      })),
                    ]}
                    selectedId={String(depthFilter)}
                    onSelect={(id) => setDepthFilter(id === 'all' || id === 'reached' ? id : Number(id))}
                  />
                </View>
              </View>
            </View>
          ) : null}
          <ListSection
            title={sectionTitle}
            trailing={
              <Pressable
                onPress={() => setShowSort((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showSort }}
                accessibilityLabel={`並び替え・絞り込み${sortSummary ? `: ${sortSummary}` : ''}`}
                hitSlop={8}
                style={({ pressed }) => [styles.sort, pressed && { opacity: PressedOpacity }]}>
                <SlidersHorizontal size={Size.iconSm} color={filtering || showSort ? colors.fg : colors.fgMuted} strokeWidth={1.5} />
                <Text variant="caption" color={filtering ? 'fg' : 'fgMuted'}>
                  {sortSummary || `${watches.length} 銘柄`}
                </Text>
              </Pressable>
            }
            footer={market.error ? `株価を読み込めませんでした: ${market.error}` : isMockProvider() ? '株価はサンプルです。設定からログインすると実際の株価になります。' : undefined}>
            {watches.length === 0 ? (
              depthFilter !== 'all' ? <ListRow title="条件に合う銘柄はありません" /> : <ListRow title="銘柄を追加" detail="＋" onPress={addToCurrent} />
            ) : null}
            {watches.map((w) => {
              const snap = snapshots[w.id];
              return snap ? (
                <WatchListRow
                  key={w.id}
                  snap={snap}
                  category={categoryForWatch(w)}
                  listColor={selectedList ? null : colorOf(firstListOf(w))}
                  loading={market.loading}
                  onPress={() => router.push({ pathname: '/watch/[id]', params: { id: w.id } })}
                />
              ) : null;
            })}
          </ListSection>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  refreshMessage: { textAlign: 'center' },
  balance: { alignItems: 'center', paddingTop: Space.s4, gap: Space.s1 },
  balanceMeta: { flexDirection: 'row', alignItems: 'center', gap: Space.s1 },
  lists: { gap: Space.s3 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: Space.s1, minHeight: 32 },
  sortPanel: { gap: Space.s2 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: Space.s3 },
  sortLabel: { width: 52 },
  sortChips: { flex: 1, minWidth: 0 },
});
