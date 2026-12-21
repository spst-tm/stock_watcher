import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chips } from '@/components/chips';
import { IconButton } from '@/components/icon-button';
import { dipStatus, InstrumentRow } from '@/components/instrument-row';
import { ListSection } from '@/components/list';
import { QuickActions } from '@/components/quick-actions';
import { Screen } from '@/components/screen';
import { SearchField } from '@/components/search-field';
import { Text } from '@/components/text';
import { sampleWatchlists } from '@/data/sample';
import { Spacing, useTheme } from '@/theme';

const ALL = 'all';

/** ウォッチ（ホーム）: 買い場の近い銘柄の数 → 操作 → 検索 → リストの切り替え → 銘柄 */
export default function WatchScreen() {
  const { colors } = useTheme();
  const [listId, setListId] = useState(ALL);

  const allItems = useMemo(() => sampleWatchlists.flatMap((l) => l.items), []);
  const items = listId === ALL ? allItems : (sampleWatchlists.find((l) => l.id === listId)?.items ?? []);

  const reached = allItems.filter((i) => dipStatus(i.quote.price, i.nextDip) === 'reached').length;
  const near = allItems.filter((i) => dipStatus(i.quote.price, i.nextDip) === 'near').length;

  return (
    <Screen
      title="ウォッチ"
      actions={
        <>
          <IconButton label="履歴" symbol={{ ios: 'clock', android: 'history', web: 'history' }} />
          <IconButton label="通知" symbol={{ ios: 'bell', android: 'notifications', web: 'notifications' }} />
        </>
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
          <Text variant="subheadline" color="fgMuted">
            （サンプル）
          </Text>
        </View>
      </View>

      <QuickActions
        actions={[
          { id: 'add', label: '銘柄を追加', symbol: { ios: 'plus', android: 'add', web: 'add' } },
          { id: 'dip', label: '押し目', symbol: { ios: 'arrow.down.to.line', android: 'vertical_align_bottom', web: 'vertical_align_bottom' } },
          { id: 'list', label: 'リスト', symbol: { ios: 'rectangle.stack', android: 'stacks', web: 'stacks' } },
          { id: 'alert', label: 'アラート', symbol: { ios: 'bell.badge', android: 'notification_add', web: 'notification_add' } },
        ]}
      />

      <SearchField placeholder="銘柄名・コードで検索" />

      <View style={styles.lists}>
        <Chips
          items={[{ id: ALL, label: 'すべて' }, ...sampleWatchlists.map((l) => ({ id: l.id, label: l.name }))]}
          selectedId={listId}
          onSelect={setListId}
        />
        <ListSection title="銘柄">
          {items.map((item) => (
            <InstrumentRow key={item.instrument.id} {...item} />
          ))}
        </ListSection>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: Spacing.lg, gap: Spacing.xxs },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  lists: { gap: Spacing.md },
});
