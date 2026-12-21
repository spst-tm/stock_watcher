import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { formatPrice } from '@/lib/format';
import type { Currency } from '@/lib/types';
import { Radius, Space, priceChangeSignal, useTheme } from '@/theme';

/** 大きく動いた日の基準（±2%） */
export const BigMoveThreshold = 0.02;

type PricePillProps = { price: number; currency: Currency; changeRate: number };

/**
 * 価格のピル。色は前日比の上昇 / 下落。SPICA に合わせて塗りは淡い地（*-wash）、文字は fg。
 * 一覧では PriceTag（文字だけ）を基本にし、これは目立たせたい所だけに使う。
 */
export function PricePill({ price, currency, changeRate }: PricePillProps) {
  const { colors } = useTheme();
  const { color, wash } = priceChangeSignal(colors, changeRate);
  return (
    <View style={[styles.pill, { backgroundColor: wash, borderColor: color }]}>
      <Text variant="pricePill">{formatPrice(price, currency)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: Space.s3,
    paddingVertical: Space.s1,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
});
