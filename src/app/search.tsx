import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Segmented } from '@/components/form';
import { ListRow, ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { getMarketDataProvider, isMockProvider } from '@/lib/market-data';
import type { Instrument, Market } from '@/lib/types';
import { addWatch, findWatchByInstrument, sortedLists, updateWatchStateWith, useWatchState } from '@/lib/watch-store';
import { fontFor, Layout, Radius, Size, Space, TextStyles, useTheme } from '@/theme';

type MarketFilter = 'all' | Market;

/** 銘柄を探してウォッチに加える。listId があればそのリストに、なければ先頭のリストに入れる */
export default function SearchScreen() {
  const { colors } = useTheme();
  const { listId } = useLocalSearchParams<{ listId?: string }>();
  const state = useWatchState();
  const [query, setQuery] = useState('');
  const [market, setMarket] = useState<MarketFilter>('all');
  const [results, setResults] = useState<Instrument[]>([]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      getMarketDataProvider()
        .searchInstruments(query, { market: market === 'all' ? undefined : market, limit: 30 })
        .then((r) => !cancelled && setResults(r))
        .catch(() => !cancelled && setResults([]));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, market]);

  const lists = sortedLists(state);
  const target = lists.find((l) => l.id === listId) ?? lists[0] ?? null;

  const add = (instrument: Instrument) => {
    const existing = findWatchByInstrument(state, instrument.id);
    const watchId = existing
      ? existing.id
      : updateWatchStateWith((s) => addWatch(s, instrument, target ? [target.id] : [], { defaultDips: true }));
    // 追加したら詳細へ進み、続けて押し目を設定する
    router.dismiss();
    router.push({ pathname: '/watch/[id]', params: { id: watchId } });
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg100 }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <View style={styles.inner}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          autoCapitalize="characters"
          placeholder="コードか名前でさがす（7203、トヨタ、AAPL）"
          placeholderTextColor={colors.fgMuted}
          accessibilityLabel="銘柄を検索"
          style={[styles.search, TextStyles.body, { backgroundColor: colors.surface, borderColor: colors.lineStrong, color: colors.fg, ...fontFor('sans', '400') }]}
        />
        <Segmented
          accessibilityLabel="市場"
          value={market}
          onChange={setMarket}
          options={[
            { value: 'all', label: 'すべて' },
            { value: 'JP', label: '日本株' },
            { value: 'US', label: '米国株' },
          ]}
        />
        <ListSection
          title={target ? `「${target.name}」に追加` : '追加先のリストがありません（未分類に入ります）'}
          footer={isMockProvider() ? 'サンプルの銘柄から検索しています。ログインすると日本株・米国株の全銘柄から探せます。' : '銘柄を追加すると、次の取り込みから株価が入ります。'}>
          {results.length === 0 ? (
            <ListRow title="見つかりませんでした" />
          ) : (
            results.map((inst) => {
              const watched = findWatchByInstrument(state, inst.id) != null;
              return (
                <ListRow
                  key={inst.id}
                  title={inst.name}
                  onPress={() => add(inst)}
                  trailing={
                    <Text variant="bodySm" color={watched ? 'fgMuted' : 'fgMuted'} tabular>
                      {watched ? 'ウォッチ中' : `${inst.market === 'JP' ? '東証' : '米国'} ${inst.symbol}`}
                    </Text>
                  }
                />
              );
            })
          )}
        </ListSection>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingVertical: Space.s4, paddingBottom: Space.s12 * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Space.s4,
  },
  // SPICA .sp-search
  search: { height: Size.targetMin, borderRadius: Radius.md, borderWidth: 1, paddingHorizontal: Space.s3 },
});
