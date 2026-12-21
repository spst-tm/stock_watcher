import { Pressable, StyleSheet, View } from 'react-native';

import { ChangePill } from '@/components/change-pill';
import { Text } from '@/components/text';
import { formatPrice } from '@/lib/format';
import type { Instrument, Quote } from '@/lib/types';
import { Layout, PressedOpacity, Spacing, useTheme } from '@/theme';

type InstrumentRowProps = {
  instrument: Instrument;
  quote: Quote;
  nextDip: number | null;
  nextDipStep: number | null;
  onPress?: () => void;
};

/**
 * ウォッチリストの銘柄行。
 * 左: 銘柄名とコード / 次の押し目まで  右: 現在値と前日比
 */
export function InstrumentRow({ instrument, quote, nextDip, nextDipStep, onPress }: InstrumentRowProps) {
  const { colors } = useTheme();
  const distance = nextDip != null ? quote.price / nextDip - 1 : null;
  const reached = distance != null && distance <= 0;
  const near = distance != null && !reached && distance <= 0.03;

  // シグナル色（黄・橙）は白背景で文字として読みにくいので、色はドットに持たせ、文字は濃くするだけにする
  let dipLabel = '押し目 未設定';
  let dipColor = colors.labelTertiary;
  let signalColor: string | null = null;
  if (nextDip != null && distance != null) {
    const price = formatPrice(nextDip, instrument.currency);
    if (reached) {
      dipLabel = `${nextDipStep}段目 ${price} に到達`;
      dipColor = colors.label;
      signalColor = colors.dipReached;
    } else {
      dipLabel = `${nextDipStep}段目 ${price} まで ${(distance * 100).toFixed(1)}%`;
      dipColor = near ? colors.label : colors.labelSecondary;
      signalColor = near ? colors.dipNear : null;
    }
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: PressedOpacity }]}>
      <View style={styles.left}>
        <Text variant="headline" numberOfLines={1}>
          {instrument.name}
        </Text>
        <View style={styles.meta}>
          <Text variant="footnote" color="labelSecondary" tabular>
            {instrument.symbol}
          </Text>
          {signalColor ? <View style={[styles.dot, { backgroundColor: signalColor }]} /> : null}
          <Text
            variant="footnote"
            tabular
            numberOfLines={1}
            style={{ color: dipColor, flexShrink: 1, fontWeight: signalColor ? '600' : '400' }}>
            {dipLabel}
          </Text>
        </View>
      </View>
      <View style={styles.right}>
        <Text variant="priceRow">{formatPrice(quote.price, instrument.currency)}</Text>
        <ChangePill rate={quote.changeRate} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Layout.instrumentRowHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  left: { flex: 1, gap: Spacing.xxs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  right: { alignItems: 'flex-end', gap: Spacing.xs },
});
