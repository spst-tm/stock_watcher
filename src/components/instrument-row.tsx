import { Pressable, StyleSheet, View } from 'react-native';

import { ChangeText } from '@/components/change-text';
import { InstrumentAvatar } from '@/components/instrument-avatar';
import { Sparkline } from '@/components/sparkline';
import { Text } from '@/components/text';
import { dipStepName } from '@/lib/dips';
import { formatPrice } from '@/lib/format';
import type { Instrument, Quote } from '@/lib/types';
import { Space, useTheme } from '@/theme';

/** 押し目まで何%以内なら「接近」とみなすか */
export const DipNearThreshold = 0.03;

export type DipStatus = 'reached' | 'near' | 'far' | 'unset';

export function dipStatus(price: number, nextDip: number | null): DipStatus {
  if (nextDip == null) return 'unset';
  const distance = price / nextDip - 1;
  if (distance <= 0) return 'reached';
  if (distance <= DipNearThreshold) return 'near';
  return 'far';
}

type InstrumentRowProps = {
  instrument: Instrument;
  quote: Quote;
  /** 古い順の終値（スパークライン用） */
  series: number[];
  nextDip: number | null;
  nextDipStep: number | null;
  onPress?: () => void;
};

/**
 * ウォッチの銘柄行（SPICA ウォレット画面の行と同じ組み方）。
 * [アイコン] 銘柄名 / 押し目の状態   [スパークライン]   価格 / 前日比
 */
export function InstrumentRow({ instrument, quote, series, nextDip, nextDipStep, onPress }: InstrumentRowProps) {
  const { colors } = useTheme();
  const status = dipStatus(quote.price, nextDip);

  let dipLabel = '押し目 未設定';
  let dipColor = colors.fgMuted;
  let ring: string | null = null;
  if (nextDip != null) {
    const distance = (quote.price / nextDip - 1) * 100;
    if (status === 'reached') {
      dipLabel = `${dipStepName(nextDipStep)} 到達`;
      dipColor = ring = colors.dipReached;
    } else {
      dipLabel = `${dipStepName(nextDipStep)} まで ${distance.toFixed(1)}%`;
      if (status === 'near') dipColor = ring = colors.dipNear;
    }
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fillSubtle }]}>
      <InstrumentAvatar instrument={instrument} ringColor={ring} />
      <View style={styles.left}>
        <Text variant="label" numberOfLines={1}>
          {instrument.name}
        </Text>
        <Text
          variant="caption"
          tabular
          numberOfLines={1}
          style={{ color: dipColor }}
          accessibilityLabel={nextDip != null ? `${dipLabel}（押し目 ${formatPrice(nextDip, instrument.currency)}）` : dipLabel}>
          {dipLabel}
        </Text>
      </View>
      <Sparkline values={series} />
      <View style={styles.right}>
        <Text variant="priceRow" style={styles.price}>
          {formatPrice(quote.price, instrument.currency)}
        </Text>
        <ChangeText rate={quote.changeRate} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  left: { flex: 1 },
  right: { alignItems: 'flex-end', minWidth: 84 },
  price: { fontSize: 14, lineHeight: 20 },
});
