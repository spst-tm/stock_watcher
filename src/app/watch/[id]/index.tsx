import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ChangePill } from '@/components/change-pill';
import { ActionRow, FieldRow, Segmented, SegmentedRow, TextArea } from '@/components/form';
import { ListRow, ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { buildSnapshot, useMarketData } from '@/hooks/use-market-data';
import { confirmDestructive, runOrShowError } from '@/lib/dialog';
import { DipStatusLabel, findOrderIssues, summarizePlan, type ResolvedDip } from '@/lib/dips';
import { formatChangeRate, formatPrice } from '@/lib/format';
import type { Currency, Priority } from '@/lib/types';
import {
  listIdsOfWatch,
  removeWatch,
  setWatchLists,
  sortedLists,
  updateWatch,
  updateWatchState,
  useWatchState,
} from '@/lib/watch-store';
import { Layout, PressedOpacity, Spacing, useTheme, type ColorToken } from '@/theme';

const priorityOptions: { value: Priority; label: string }[] = [
  { value: 'high', label: '高' },
  { value: 'medium', label: '中' },
  { value: 'low', label: '低' },
];

/** 銘柄の詳細: 段階的な押し目・試算・リスト・メモ */
export default function WatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const state = useWatchState();
  const watch = state.watches[id];
  const instrument = watch ? state.instruments[watch.instrumentId] : undefined;
  const instruments = useMemo(() => (instrument ? [instrument] : []), [instrument]);
  const market = useMarketData(instruments);

  if (!watch || !instrument) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.backgroundGrouped }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text variant="body" color="labelSecondary">
          この銘柄はウォッチから外されています。
        </Text>
      </View>
    );
  }

  const snap = buildSnapshot(state, watch, market)!;
  const { quote, dips, basePrice, high52 } = snap;
  const currency = instrument.currency;
  const plan = summarizePlan(dips);
  const orderIssues = findOrderIssues(dips);
  const needsBase = dips.some((d) => d.kind === 'drawdown_pct') && basePrice == null;
  const lists = sortedLists(state);
  const memberOf = new Set(listIdsOfWatch(state, watch.id));

  const openDip = (levelId?: string) =>
    router.push({ pathname: '/watch/[id]/dip', params: levelId ? { id: watch.id, levelId } : { id: watch.id } });

  const toggleList = (listId: string) => {
    const next = new Set(memberOf);
    if (next.has(listId)) next.delete(listId);
    else next.add(listId);
    updateWatchState((s) => setWatchLists(s, watch.id, [...next]));
  };

  const remove = async () => {
    const ok = await confirmDestructive(
      `${instrument.name}をウォッチから外しますか？`,
      '押し目の設定とメモも消えます。',
      '外す',
    );
    if (!ok) return;
    router.back();
    updateWatchState((s) => removeWatch(s, watch.id));
  };

  let dipFooter = '押し目は上の段から順に安くなるように設定します。';
  if (needsBase) dipFooter = '下落率の段は基準価格が決まるまで価格が出ません。下の「基準価格」を設定してください。';
  else if (orderIssues.length > 0) dipFooter = `${orderIssues.join('・')}段目が上の段より高い価格になっています。`;

  return (
    <ScrollView style={{ backgroundColor: colors.backgroundGrouped }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: instrument.name }} />
      <View style={styles.inner}>
        {/* 現在値 */}
        <View style={styles.hero}>
          <Text variant="subheadline" color="labelSecondary" tabular>
            {instrument.market === 'JP' ? '東証' : '米国'} {instrument.symbol}
          </Text>
          <Text variant="title1" numberOfLines={2}>
            {instrument.name}
          </Text>
          {quote ? (
            <View style={styles.heroPrice}>
              <Text variant="priceHero">{formatPrice(quote.price, currency)}</Text>
              <ChangePill rate={quote.changeRate} />
            </View>
          ) : (
            <Text variant="body" color="labelSecondary">
              {market.loading ? '株価を読み込み中…' : '株価を取得できませんでした'}
            </Text>
          )}
          {high52 != null ? (
            <Text variant="footnote" color="labelSecondary" tabular>
              52週高値 {formatPrice(high52, currency)}
              {quote ? `（高値から ${formatChangeRate(quote.price / high52 - 1)}）` : ''}
            </Text>
          ) : null}
        </View>

        {/* 押し目 */}
        <ListSection header="段階的な押し目" footer={dipFooter}>
          {dips.map((dip) => (
            <DipRow key={dip.id} dip={dip} currency={currency} basePrice={basePrice} onPress={() => openDip(dip.id)} />
          ))}
          <ActionRow title="＋ 押し目を追加" onPress={() => openDip()} disabled={dips.length >= 10} />
        </ListSection>

        {/* 試算 */}
        {plan.totalShares > 0 ? (
          <ListSection
            header="試算"
            footer={
              plan.incomplete
                ? '価格が決まっていない段は含めていません。'
                : 'スキップした段は含めません。購入済みの段は入力した取得単価で計算します。'
            }>
            <ListRow title="予定株数（合計）" detail={`${plan.totalShares.toLocaleString()}株`} />
            <ListRow title="予算（合計）" detail={formatPrice(plan.totalCost, currency)} />
            {plan.averagePrice != null ? <ListRow title="平均取得単価" detail={formatPrice(plan.averagePrice, currency)} /> : null}
            {plan.boughtShares > 0 && plan.boughtAveragePrice != null ? (
              <ListRow
                title="購入済み"
                detail={`${plan.boughtShares.toLocaleString()}株・平均 ${formatPrice(plan.boughtAveragePrice, currency)}`}
              />
            ) : null}
          </ListSection>
        ) : null}

        {/* 基準価格 */}
        <BasePriceSection
          key={`${watch.id}:${watch.basePrice ?? 'auto'}`}
          watchId={watch.id}
          basePrice={watch.basePrice}
          high52={high52}
          currency={currency}
        />

        {/* リスト */}
        <ListSection header="入れるリスト" footer={lists.length === 0 ? 'ウォッチ画面の「リストを編集」から作れます。' : '1つの銘柄を複数のリストに入れられます。'}>
          {lists.map((list) => (
            <CheckRow key={list.id} title={list.name} checked={memberOf.has(list.id)} onPress={() => toggleList(list.id)} />
          ))}
          {lists.length === 0 ? <ListRow title="リストがありません" /> : null}
        </ListSection>

        {/* 優先度・メモ */}
        <ListSection header="優先度">
          <SegmentedRow>
            <Segmented
              accessibilityLabel="優先度"
              options={priorityOptions}
              value={watch.priority}
              onChange={(priority) => updateWatchState((s) => updateWatch(s, watch.id, { priority }))}
            />
          </SegmentedRow>
        </ListSection>

        <ListSection header="メモ">
          <NoteField key={watch.id} watchId={watch.id} note={watch.note} />
        </ListSection>

        <ListSection>
          <ActionRow title="ウォッチから外す" color="loss" align="center" onPress={remove} />
        </ListSection>
      </View>
    </ScrollView>
  );
}

const statusColor: Record<ResolvedDip['displayStatus'], ColorToken> = {
  pending: 'labelSecondary',
  reached: 'label',
  bought: 'labelSecondary',
  skipped: 'labelTertiary',
};

function DipRow({ dip, currency, basePrice, onPress }: { dip: ResolvedDip; currency: Currency; basePrice: number | null; onPress: () => void }) {
  const { colors } = useTheme();
  const done = dip.displayStatus === 'bought' || dip.displayStatus === 'skipped';
  const near = dip.displayStatus === 'pending' && dip.distance != null && dip.distance <= 0.03;
  const signal = dip.displayStatus === 'reached' ? colors.dipReached : near ? colors.dipNear : null;

  let condition = '';
  if (dip.kind === 'drawdown_pct') {
    condition = `基準から −${dip.value}%${basePrice == null ? '（基準価格が未設定）' : ''}`;
  } else if (dip.kind === 'moving_average') {
    condition = `${dip.value}日移動平均`;
  }
  const detail = [condition, dip.shares ? `${dip.shares.toLocaleString()}株` : null].filter(Boolean).join('・');

  let right = DipStatusLabel[dip.displayStatus];
  if (dip.displayStatus === 'pending' && dip.distance != null) right = `あと ${(dip.distance * 100).toFixed(1)}%`;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.dipRow, pressed && { opacity: PressedOpacity }]}>
      <View style={styles.dipStep}>
        <Text variant="footnote" color="labelSecondary">
          {dip.step}段目
        </Text>
      </View>
      <View style={styles.dipMain}>
        <Text
          variant="headline"
          tabular
          style={done ? { color: colors.labelTertiary, textDecorationLine: dip.displayStatus === 'skipped' ? 'line-through' : 'none' } : undefined}>
          {dip.targetPrice != null ? formatPrice(dip.targetPrice, currency) : '—'}
        </Text>
        {detail ? (
          <Text variant="footnote" color="labelSecondary" tabular numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      <View style={styles.dipRight}>
        {signal ? <View style={[styles.dot, { backgroundColor: signal }]} /> : null}
        <Text variant="subheadline" color={statusColor[dip.displayStatus]} tabular style={{ fontWeight: signal ? '600' : '400' }}>
          {right}
        </Text>
      </View>
    </Pressable>
  );
}

function CheckRow({ title, checked, onPress }: { title: string; checked: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={({ pressed }) => [styles.checkRow, pressed && { opacity: PressedOpacity }]}>
      <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </Text>
      {checked ? <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={18} tintColor={colors.tint} /> : null}
    </Pressable>
  );
}

function BasePriceSection({ watchId, basePrice, high52, currency }: { watchId: string; basePrice: number | null; high52: number | null; currency: Currency }) {
  const [mode, setMode] = useState<'auto' | 'manual'>(basePrice == null ? 'auto' : 'manual');
  const [text, setText] = useState(basePrice != null ? String(basePrice) : high52 != null ? String(high52) : '');

  const save = () => {
    const value = Number(text.replace(/,/g, ''));
    runOrShowError(() => updateWatchState((s) => updateWatch(s, watchId, { basePrice: value })));
  };

  return (
    <ListSection
      header="基準価格（下落率の押し目に使う）"
      footer={mode === 'auto' ? `直近52週の高値を使います${high52 != null ? `（いまは ${formatPrice(high52, currency)}）` : ''}。` : '入力した価格から何 % 下がったかで押し目を決めます。'}>
      <SegmentedRow>
        <Segmented
          accessibilityLabel="基準価格の決め方"
          value={mode}
          onChange={(next) => {
            setMode(next);
            if (next === 'auto') updateWatchState((s) => updateWatch(s, watchId, { basePrice: null }));
          }}
          options={[
            { value: 'auto', label: '52週高値' },
            { value: 'manual', label: '自分で決める' },
          ]}
        />
      </SegmentedRow>
      {mode === 'manual' ? (
        <FieldRow
          label="基準価格"
          value={text}
          onChangeText={setText}
          onBlur={save}
          onSubmitEditing={save}
          keyboardType="decimal-pad"
          placeholder="0"
          unit={currency === 'JPY' ? '円' : 'ドル'}
        />
      ) : null}
    </ListSection>
  );
}

function NoteField({ watchId, note }: { watchId: string; note: string | null }) {
  const [text, setText] = useState(note ?? '');
  return (
    <TextArea
      value={text}
      onChangeText={setText}
      onBlur={() => updateWatchState((s) => updateWatch(s, watchId, { note: text }))}
      placeholder="買いたい理由、決算の予定など"
      accessibilityLabel="メモ"
    />
  );
}

const styles = StyleSheet.create({
  scroll: { paddingVertical: Spacing.lg, paddingBottom: Spacing.huge * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Spacing.xxl,
  },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { gap: Spacing.xs },
  heroPrice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.xs },
  dipRow: {
    minHeight: Layout.instrumentRowHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  dipStep: { width: 44 },
  dipMain: { flex: 1, gap: Spacing.xxs },
  dipRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  checkRow: {
    minHeight: Layout.rowMinHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
