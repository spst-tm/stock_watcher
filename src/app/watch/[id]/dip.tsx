import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ActionRow, FieldRow, HeaderTextButton, Segmented, SegmentedRow } from '@/components/form';
import { ListRow, ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { buildSnapshot, useMarketData } from '@/hooks/use-market-data';
import { confirmDestructive, runOrShowError } from '@/lib/dialog';
import { BaseRefLabel, dipStepName, dipTargetPrice, distanceToTarget } from '@/lib/dips';
import { formatPrice } from '@/lib/format';
import type { DipStoredStatus } from '@/lib/types';
import {
  addDipLevel,
  dipLevelsOfWatch,
  removeDipLevel,
  updateDipLevel,
  updateWatchState,
  updateWatchStateWith,
  useWatchState,
} from '@/lib/watch-store';
import { Layout, Space, useTheme } from '@/theme';

type EditableKind = 'price' | 'drawdown_pct';

function parseNumber(text: string): number | null {
  const t = text.replace(/[,\s]/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

/** 押し目1段の追加・編集 */
export default function DipEditScreen() {
  const { id, levelId } = useLocalSearchParams<{ id: string; levelId?: string }>();
  const { colors } = useTheme();
  const state = useWatchState();
  const watch = state.watches[id];
  const instrument = watch ? state.instruments[watch.instrumentId] : undefined;
  const level = levelId ? state.dipLevels.find((d) => d.id === levelId) : undefined;
  const instruments = useMemo(() => (instrument ? [instrument] : []), [instrument]);
  // 1銘柄だけなので、どの基準でも計算できるよう3年分を読む
  const longHistory = useMemo(() => new Set(instruments.map((i) => i.id)), [instruments]);
  const market = useMarketData(instruments, longHistory);

  const step = level?.step ?? (watch ? dipLevelsOfWatch(state, watch.id).length + 1 : 1);
  const [kind, setKind] = useState<EditableKind>(level?.kind === 'drawdown_pct' ? 'drawdown_pct' : 'price');
  const [valueText, setValueText] = useState(level ? String(level.value) : '');
  const [sharesText, setSharesText] = useState(level?.shares != null ? String(level.shares) : '');
  const [status, setStatus] = useState<DipStoredStatus>(level?.status ?? 'pending');
  const [boughtText, setBoughtText] = useState(level?.boughtPrice != null ? String(level.boughtPrice) : '');

  if (!watch || !instrument) {
    return <Stack.Screen options={{ title: '押し目' }} />;
  }

  const snap = buildSnapshot(state, watch, market);
  const currency = instrument.currency;
  const value = parseNumber(valueText);
  const shares = parseNumber(sharesText);
  const target = value != null && !Number.isNaN(value) && value > 0 ? dipTargetPrice({ kind, value }, { basePrice: snap?.basePrice ?? null }) : null;
  const price = snap?.quote?.price ?? null;

  const save = () => {
    if (value == null || Number.isNaN(value)) {
      runOrShowError(() => {
        throw new Error(kind === 'price' ? '押し目の価格を入力してください' : '下落率を入力してください');
      });
      return;
    }
    if (shares != null && Number.isNaN(shares)) {
      runOrShowError(() => {
        throw new Error('株数は数字で入力してください');
      });
      return;
    }
    const bought = parseNumber(boughtText);
    const ok = runOrShowError(() => {
      if (level) {
        updateWatchState((s) =>
          updateDipLevel(s, level.id, {
            kind,
            value,
            shares,
            status,
            boughtPrice: status === 'bought' && bought != null && !Number.isNaN(bought) ? bought : null,
          }),
        );
      } else {
        updateWatchStateWith((s) => addDipLevel(s, watch.id, { kind, value, shares }));
      }
    });
    if (ok) router.back();
  };

  const remove = async () => {
    if (!level) return;
    if (!(await confirmDestructive(`${dipStepName(level.step)}を削除しますか？`, '下の段は繰り上がります。'))) return;
    router.back();
    updateWatchState((s) => removeDipLevel(s, level.id));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg100 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen
        options={{
          title: `押し目 ${dipStepName(step)}`,
          headerLeft: () => <HeaderTextButton title="キャンセル" onPress={() => router.back()} />,
          headerRight: () => <HeaderTextButton title="保存" bold onPress={save} />,
        }}
      />
      <View style={styles.inner}>
        <Text variant="bodySm" color="fgMuted">
          {instrument.name}
          {price != null ? `・現在 ${formatPrice(price, currency)}` : ''}
        </Text>

        <ListSection title="決め方">
          <SegmentedRow>
            <Segmented
              accessibilityLabel="押し目の決め方"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'price', label: '価格で指定' },
                { value: 'drawdown_pct', label: '基準からの下落率' },
              ]}
            />
          </SegmentedRow>
          <FieldRow
            label={kind === 'price' ? '押し目の価格' : '下落率'}
            value={valueText}
            onChangeText={setValueText}
            keyboardType="decimal-pad"
            placeholder={kind === 'price' ? '0' : '10'}
            unit={kind === 'price' ? (currency === 'JPY' ? '円' : 'ドル') : '%'}
            autoFocus={!level}
          />
          <FieldRow label="買う株数" value={sharesText} onChangeText={setSharesText} keyboardType="number-pad" placeholder="未定" unit="株" />
        </ListSection>

        <ListSection
          title="プレビュー"
          footer={
            kind === 'drawdown_pct'
              ? snap?.basePrice != null
                ? `${watch.basePrice != null ? '基準価格' : BaseRefLabel[watch.baseRef ?? 'high_1y']} ${formatPrice(snap.basePrice, currency)} から計算しています。`
                : '基準の価格がまだ計算できません。銘柄の詳細で「押し目の基準」を確かめてください。'
              : undefined
          }>
          <ListRow title="押し目の価格" detail={target != null ? formatPrice(target, currency) : '—'} />
          <ListRow
            title="現在値から"
            detail={target != null && price != null ? `あと ${(distanceToTarget(price, target) * 100).toFixed(1)}%` : '—'}
          />
          <ListRow
            title="この段の予算"
            detail={target != null && shares != null && !Number.isNaN(shares) ? formatPrice(target * shares, currency) : '—'}
          />
        </ListSection>

        {level ? (
          <ListSection title="状態" footer="「到達」は株価から自動で判定します。買ったら「購入済み」にすると、試算に反映されます。">
            <SegmentedRow>
              <Segmented
                accessibilityLabel="状態"
                value={status}
                onChange={setStatus}
                options={[
                  { value: 'pending', label: '未購入' },
                  { value: 'bought', label: '購入済み' },
                  { value: 'skipped', label: 'スキップ' },
                ]}
              />
            </SegmentedRow>
            {status === 'bought' ? (
              <FieldRow
                label="取得単価"
                value={boughtText}
                onChangeText={setBoughtText}
                keyboardType="decimal-pad"
                placeholder={target != null ? String(Math.round(target * 100) / 100) : '0'}
                unit={currency === 'JPY' ? '円' : 'ドル'}
              />
            ) : null}
          </ListSection>
        ) : null}

        {level ? (
          <ListSection>
            <ActionRow title="この段を削除" color="danger" align="center" onPress={remove} />
          </ListSection>
        ) : null}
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
    gap: Space.s6,
  },
});
