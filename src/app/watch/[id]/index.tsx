import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { ChangeText } from '@/components/change-text';
import { ActionRow, FieldRow, Segmented, SegmentedRow, TextArea } from '@/components/form';
import { ListRow, ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { buildSnapshot, useMarketData } from '@/hooks/use-market-data';
import { confirmDestructive, runOrShowError } from '@/lib/dialog';
import {
  BaseRefLabel,
  BaseRefs,
  dipStepName,
  DipStatusLabel,
  findOrderIssues,
  referencePrice,
  summarizePlan,
  type ResolvedDip,
} from '@/lib/dips';
import { formatChangeRate, formatPrice } from '@/lib/format';
import type { DailyBar } from '@/lib/market-data';
import type { BaseRef, Currency, Priority } from '@/lib/types';
import {
  listIdsOfWatch,
  removeWatch,
  setWatchLists,
  sortedLists,
  updateWatch,
  updateWatchState,
  useWatchState,
} from '@/lib/watch-store';
import { dipStepColor, Layout, PressedOpacity, Size, Space, useTheme, type ColorToken } from '@/theme';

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
  // 1銘柄だけなので、どの基準でも値を見せられるよう3年分を読む
  const longHistory = useMemo(() => new Set(instruments.map((i) => i.id)), [instruments]);
  const market = useMarketData(instruments, longHistory);

  if (!watch || !instrument) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg100 }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text variant="body" color="fgMuted">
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
  if (needsBase) dipFooter = '下落率の段は基準価格が決まるまで価格が出ません。下の「押し目の基準」を選ぶか、価格を決めてください。';
  else if (orderIssues.length > 0) dipFooter = `${orderIssues.map(dipStepName).join('・')} が上の段より高い価格になっています。`;

  return (
    <ScrollView style={{ backgroundColor: colors.bg100 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: instrument.name }} />
      <View style={styles.inner}>
        {/* 現在値 */}
        <View style={styles.hero}>
          <Text variant="bodySm" color="fgMuted" tabular>
            {instrument.market === 'JP' ? '東証' : '米国'} {instrument.symbol}
          </Text>
          <Text variant="title" numberOfLines={2}>
            {instrument.name}
          </Text>
          {quote ? (
            <View style={styles.heroPrice}>
              <Text variant="priceHero">{formatPrice(quote.price, currency)}</Text>
              <ChangeText rate={quote.changeRate} />
            </View>
          ) : (
            <Text variant="body" color="fgMuted">
              {market.loading ? '株価を読み込み中…' : '株価を取得できませんでした'}
            </Text>
          )}
          {high52 != null ? (
            <Text variant="caption" color="fgMuted" tabular>
              52週高値 {formatPrice(high52, currency)}
              {quote ? `（高値から ${formatChangeRate(quote.price / high52 - 1)}）` : ''}
            </Text>
          ) : null}
        </View>

        {/* 押し目 */}
        <ListSection title="段階的な押し目" footer={dipFooter}>
          {dips.map((dip) => (
            <DipRow
              key={dip.id}
              dip={dip}
              currency={currency}
              basePrice={basePrice}
              baseLabel={watch.basePrice != null ? '基準価格' : BaseRefLabel[watch.baseRef ?? 'high_1y']}
              onPress={() => openDip(dip.id)}
            />
          ))}
          <ActionRow title="＋ 押し目を追加" onPress={() => openDip()} disabled={dips.length >= 10} />
        </ListSection>

        {/* 試算 */}
        {plan.totalShares > 0 ? (
          <ListSection
            title="試算"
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

        {/* 押し目の基準 */}
        <BasePriceSection
          key={`${watch.id}:${watch.basePrice ?? 'auto'}`}
          watchId={watch.id}
          basePrice={watch.basePrice}
          baseRef={watch.baseRef ?? 'high_1y'}
          bars={snap.bars}
          high52={high52}
          currency={currency}
        />

        {/* リスト */}
        <ListSection title="入れるリスト" footer={lists.length === 0 ? 'ウォッチ画面の「リストを編集」から作れます。' : '1つの銘柄を複数のリストに入れられます。'}>
          {lists.map((list) => (
            <CheckRow key={list.id} title={list.name} checked={memberOf.has(list.id)} onPress={() => toggleList(list.id)} />
          ))}
          {lists.length === 0 ? <ListRow title="リストがありません" /> : null}
        </ListSection>

        {/* 優先度・メモ */}
        <ListSection title="優先度">
          <SegmentedRow>
            <Segmented
              accessibilityLabel="優先度"
              options={priorityOptions}
              value={watch.priority}
              onChange={(priority) => updateWatchState((s) => updateWatch(s, watch.id, { priority }))}
            />
          </SegmentedRow>
        </ListSection>

        <ListSection title="メモ">
          <NoteField key={watch.id} watchId={watch.id} note={watch.note} />
        </ListSection>

        <ListSection>
          <ActionRow title="ウォッチから外す" color="danger" align="center" onPress={remove} />
        </ListSection>
      </View>
    </ScrollView>
  );
}

const statusColor: Record<ResolvedDip['displayStatus'], ColorToken> = {
  pending: 'fgMuted',
  reached: 'fg',
  bought: 'fgMuted',
  skipped: 'fgMuted',
};

function DipRow({
  dip,
  currency,
  basePrice,
  baseLabel,
  onPress,
}: {
  dip: ResolvedDip;
  currency: Currency;
  basePrice: number | null;
  baseLabel: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const done = dip.displayStatus === 'bought' || dip.displayStatus === 'skipped';
  const near = dip.displayStatus === 'pending' && dip.distance != null && dip.distance <= 0.03;
  const signal = dip.displayStatus === 'reached' ? colors.dipReached : near ? colors.dipNear : null;

  let condition = '';
  if (dip.kind === 'drawdown_pct') {
    condition = `${baseLabel}から −${dip.value}%${basePrice == null ? '（まだ計算できません）' : ''}`;
  } else if (dip.kind === 'moving_average') {
    condition = `${dip.value}日移動平均`;
  }
  const detail = [condition, dip.shares ? `${dip.shares.toLocaleString()}株` : null].filter(Boolean).join('・');

  let right = DipStatusLabel[dip.displayStatus];
  if (dip.displayStatus === 'pending' && dip.distance != null) right = `あと ${(dip.distance * 100).toFixed(1)}%`;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.dipRow, pressed && { opacity: PressedOpacity }]}>
      <View style={styles.dipStep} accessible accessibilityLabel={dipStepName(dip.step)}>
        <View style={[styles.stepBar, { backgroundColor: dipStepColor(dip.step) }]} />
        <View>
          <Text variant="caption" color="fgMuted">
            Depth
          </Text>
          <Text variant="label" tabular style={{ color: dipStepColor(dip.step), fontWeight: '700' }}>
            Lv.{dip.step}
          </Text>
        </View>
      </View>
      <View style={styles.dipMain}>
        <Text
          variant="heading"
          tabular
          style={done ? { color: colors.fgMuted, textDecorationLine: dip.displayStatus === 'skipped' ? 'line-through' : 'none' } : undefined}>
          {dip.targetPrice != null ? formatPrice(dip.targetPrice, currency) : '—'}
        </Text>
        {detail ? (
          <Text variant="caption" color="fgMuted" tabular numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      <View style={styles.dipRight}>
        {signal ? <View style={[styles.dot, { backgroundColor: signal }]} /> : null}
        <Text variant="bodySm" color={statusColor[dip.displayStatus]} tabular style={{ fontWeight: signal ? '600' : '400' }}>
          {right}
        </Text>
      </View>
    </Pressable>
  );
}

function CheckRow({ title, detail, checked, onPress }: { title: string; detail?: string; checked: boolean; onPress: () => void }) {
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
      {detail ? (
        <Text variant="bodySm" color="fgMuted" tabular>
          {detail}
        </Text>
      ) : null}
      {checked ? <Check size={Size.iconMd} color={colors.primary} strokeWidth={1.5} /> : null}
    </Pressable>
  );
}

/** 下落率の押し目の基準: 1年高値（既定）・半年高値・3年高値・200日移動平均・自分で決める */
function BasePriceSection({
  watchId,
  basePrice,
  baseRef,
  bars,
  high52,
  currency,
}: {
  watchId: string;
  basePrice: number | null;
  baseRef: BaseRef;
  bars: DailyBar[];
  high52: number | null;
  currency: Currency;
}) {
  const [manual, setManual] = useState(basePrice != null);
  const [text, setText] = useState(basePrice != null ? String(basePrice) : high52 != null ? String(high52) : '');

  const save = () => {
    const value = Number(text.replace(/,/g, ''));
    runOrShowError(() => updateWatchState((s) => updateWatch(s, watchId, { basePrice: value })));
  };
  const chooseRef = (ref: BaseRef) => {
    setManual(false);
    updateWatchState((s) => updateWatch(s, watchId, { baseRef: ref, basePrice: null }));
  };

  return (
    <ListSection
      title="押し目の基準（下落率の段に使う）"
      footer={
        manual
          ? '入力した価格から何 % 下がったかで押し目を決めます。'
          : `${BaseRefLabel[baseRef]}から何 % 下がったかで押し目を決めます。3年高値は株価の取り込みがそろうまで、ある分の期間で計算します。`
      }>
      {BaseRefs.map((ref) => {
        const value = referencePrice(ref, bars);
        return (
          <CheckRow
            key={ref}
            title={ref === 'high_1y' ? `${BaseRefLabel[ref]}（52週・標準）` : BaseRefLabel[ref]}
            detail={value != null ? formatPrice(value, currency) : '—'}
            checked={!manual && baseRef === ref}
            onPress={() => chooseRef(ref)}
          />
        );
      })}
      <CheckRow title="自分で決める" checked={manual} onPress={() => setManual(true)} />
      {manual ? (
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
  scroll: { paddingVertical: Space.s4, paddingBottom: Space.s12 * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Space.s6,
  },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { gap: Space.s1 },
  heroPrice: { flexDirection: 'row', alignItems: 'center', gap: Space.s3, marginTop: Space.s1 },
  dipRow: {
    minHeight: Layout.instrumentRowHeight,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  dipStep: { width: 56, flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  stepBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  dipMain: { flex: 1, gap: Space.s1 },
  dipRight: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  checkRow: {
    minHeight: Layout.rowMinHeight,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
});
