import { Pressable, StyleSheet, View } from 'react-native';

import { ChangeText } from '@/components/change-text';
import { InstrumentAvatar } from '@/components/instrument-avatar';
import { PricePill } from '@/components/price-pill';
import { Sparkline } from '@/components/sparkline';
import { Text } from '@/components/text';
import { formatPrice } from '@/lib/format';
import type { Instrument, Quote } from '@/lib/types';
import { Layout, PressedOpacity, Spacing, useTheme } from '@/theme';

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
 * ウォッチの銘柄行。
 * [アイコン] 銘柄名 / 押し目の状態   [スパークライン]   [価格ピル / 前日比]
 */
export function InstrumentRow({ instrument, quote, series, nextDip, nextDipStep, onPress }: InstrumentRowProps) {
  const { colors } = useTheme();
  const status = dipStatus(quote.price, nextDip);

  let dipLabel = '押し目 未設定';
  let dipColor = colors.fgSubtle;
  let ring: string | null = null;
  if (nextDip != null) {
    const distance = (quote.price / nextDip - 1) * 100;
    if (status === 'reached') {
      dipLabel = `${nextDipStep}段目に到達`;
      dipColor = ring = colors.dipReached;
    } else {
      dipLabel = `${nextDipStep}段目まで ${distance.toFixed(1)}%`;
      dipColor = status === 'near' ? colors.dipNear : colors.fgMuted;
      ring = status === 'near' ? colors.dipNear : null;
    }
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: PressedOpacity }]}>
      <InstrumentAvatar instrument={instrument} ringColor={ring} />
      <View style={styles.left}>
        <Text variant="headline" numberOfLines={1}>
          {instrument.name}
        </Text>
        <Text
          variant="footnote"
          tabular
          numberOfLines={1}
          style={{ color: dipColor, fontWeight: ring ? '600' : '400' }}
          accessibilityLabel={nextDip != null ? `${dipLabel}（押し目 ${formatPrice(nextDip, instrument.currency)}）` : dipLabel}>
          {dipLabel}
        </Text>
      </View>
      <Sparkline values={series} />
      <View style={styles.right}>
        <PricePill price={quote.price} currency={instrument.currency} changeRate={quote.changeRate} />
        <ChangeText rate={quote.changeRate} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Layout.instrumentRowHeight,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  left: { flex: 1, gap: Spacing.xxs },
  right: { alignItems: 'flex-end', gap: Spacing.xs },
});
