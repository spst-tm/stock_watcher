import { router } from 'expo-router';
import { BellRing } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { useWatchSnapshots, type WatchSnapshot } from '@/hooks/use-market-data';
import { AlertKindLabel, evaluateWatchAlerts, type AlertCandidate } from '@/lib/alerts';
import { dipStepName } from '@/lib/dips';
import { formatChangeRate, formatPrice } from '@/lib/format';
import { useWatchState } from '@/lib/watch-store';
import { Layout, PressedOpacity, Space, useTheme } from '@/theme';

/**
 * アラート: いまの株価で押し目に到達・接近している銘柄と、急落した銘柄。
 * 引け後の判定ジョブ（supabase/functions/evaluate-alerts）は同じ規則で判定し、Web Push で知らせる。
 */
export default function AlertsScreen() {
  const state = useWatchState();
  const { snapshots } = useWatchSnapshots(state);

  const items: { alert: AlertCandidate; snap: WatchSnapshot }[] = [];
  for (const snap of Object.values(snapshots)) {
    if (!snap.quote) continue;
    for (const alert of evaluateWatchAlerts({ watchId: snap.watch.id, dips: snap.dips, quote: snap.quote })) {
      items.push({ alert, snap });
    }
  }
  const order = { dip_reached: 0, sharp_drop: 1, dip_near: 2 } as const;
  items.sort((a, b) => order[a.alert.kind] - order[b.alert.kind] || a.alert.rate - b.alert.rate);

  const sections = (['dip_reached', 'sharp_drop', 'dip_near'] as const)
    .map((kind) => ({ kind, rows: items.filter((i) => i.alert.kind === kind) }))
    .filter((s) => s.rows.length > 0);

  return (
    <Screen title="アラート">
      {sections.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="アラートはまだありません"
          message="押し目に到達・接近した銘柄や、急落した銘柄がここに並びます。"
        />
      ) : (
        sections.map((section, i) => (
          <ListSection
            key={section.kind}
            title={AlertKindLabel[section.kind]}
            footer={[
              section.kind === 'dip_near' ? '押し目まで 3% 以内の段です。' : section.kind === 'sharp_drop' ? '前日比 −5% 以下の銘柄です。' : null,
              i === sections.length - 1 ? 'いまの株価で判定しています。' : null,
            ]
              .filter(Boolean)
              .join('')}>
            {section.rows.map(({ alert, snap }) => (
              <AlertRow key={`${alert.kind}:${alert.watchId}:${alert.dipLevelId ?? ''}`} alert={alert} snap={snap} />
            ))}
          </ListSection>
        ))
      )}
    </Screen>
  );
}

function AlertRow({ alert, snap }: { alert: AlertCandidate; snap: WatchSnapshot }) {
  const { colors } = useTheme();
  const { instrument } = snap;
  const signal = alert.kind === 'dip_reached' ? colors.dipReached : alert.kind === 'dip_near' ? colors.dipNear : colors.loss;
  let detail: string;
  if (alert.kind === 'sharp_drop') {
    detail = `前日比 ${formatChangeRate(alert.rate)}`;
  } else {
    const target = formatPrice(alert.targetPrice!, instrument.currency);
    detail =
      alert.kind === 'dip_reached'
        ? `${dipStepName(alert.step)} ${target} に到達`
        : `${dipStepName(alert.step)} ${target} まで ${(alert.rate * 100).toFixed(1)}%`;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/watch/[id]', params: { id: alert.watchId } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: PressedOpacity }]}>
      <View style={[styles.dot, { backgroundColor: signal }]} />
      <View style={styles.main}>
        <Text variant="heading" numberOfLines={1}>
          {instrument.name}
        </Text>
        <Text variant="caption" color="fgMuted" tabular numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Text variant="priceRow">{formatPrice(alert.price, instrument.currency)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Layout.instrumentRowHeight,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  main: { flex: 1, gap: Space.s1 },
});
