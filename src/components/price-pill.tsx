import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { formatPrice } from '@/lib/format';
import type { Currency } from '@/lib/types';
import { Radius, Spacing, priceChangeSignal, useTheme } from '@/theme';

/** 塗りつぶしにする値動きの大きさ（2% 以上は「大きく動いた」として目立たせる） */
export const BigMoveThreshold = 0.02;

type PricePillProps = { price: number; currency: Currency; changeRate: number };

/**
 * Robinhood 風の価格ピル。色は前日比の上昇 / 下落。
 * 大きく動いた日（±2% 以上）は塗りつぶし、それ以外は枠線だけにする。
 */
export function PricePill({ price, currency, changeRate }: PricePillProps) {
  const { colors } = useTheme();
  const { color } = priceChangeSignal(colors, changeRate);
  const filled = Math.abs(changeRate) >= BigMoveThreshold;
  return (
    <View
      style={[
        styles.pill,
        filled ? { backgroundColor: color, borderColor: color } : { borderColor: color },
      ]}>
      <Text variant="pricePill" style={{ color: filled ? colors.fgOnColor : color }}>
        {formatPrice(price, currency)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 92,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 1,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
  },
});
