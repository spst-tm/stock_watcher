import { ArrowDownToLine, Bell, Clock, Layers, Plus } from 'lucide-react-native';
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
import { Space, useTheme } from '@/theme';

const ALL = 'all';

/** ウォッチ（ホーム）。SPICA のウォレット画面と同じ組み方: 大きな数字 → 操作 → 切り替え → グループ化した一覧 */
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
      leading={<IconButton label="履歴" icon={Clock} />}
      actions={<IconButton label="通知" icon={Bell} />}>
      {/* .sp-balance: いちばん大事な数字を大きく */}
      <View style={styles.balance} accessible>
        <Text variant="caption" color="fgMuted" style={styles.balanceLabel}>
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

      <QuickActions
        actions={[
          { id: 'add', label: '銘柄を追加', icon: Plus, primary: true },
          { id: 'dip', label: '押し目', icon: ArrowDownToLine },
          { id: 'list', label: 'リスト', icon: Layers },
          { id: 'alert', label: 'アラート', icon: Bell },
        ]}
      />

      <SearchField placeholder="銘柄名・コードでさがす" />

      <View style={styles.lists}>
        <Chips
          items={[{ id: ALL, label: 'すべて' }, ...sampleWatchlists.map((l) => ({ id: l.id, label: l.name }))]}
          selectedId={listId}
          onSelect={setListId}
        />
        <ListSection title="銘柄" meta={`${items.length} 銘柄・サンプル`}>
          {items.map((item) => (
            <InstrumentRow key={item.instrument.id} {...item} />
          ))}
        </ListSection>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  balance: { alignItems: 'center', paddingTop: Space.s4, gap: Space.s1 },
  balanceLabel: { fontSize: 13 },
  balanceMeta: { flexDirection: 'row', alignItems: 'center', gap: Space.s1 },
  lists: { gap: Space.s3 },
});
