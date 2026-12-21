import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { formatChangeRate } from '@/lib/format';
import { Radius, Spacing, priceChangeColor, useTheme } from '@/theme';

/** 前日比のピル（Robinhood 風。色は上昇/下落の意味だけを持つ） */
export function ChangePill({ rate }: { rate: number }) {
  const { colors } = useTheme();
  const color = priceChangeColor(colors, rate);
  return (
    <View style={[styles.pill, { backgroundColor: color }]}>
      <Text variant="change" style={styles.label} accessibilityLabel={`前日比 ${formatChangeRate(rate)}`}>
        {formatChangeRate(rate)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 84,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
    alignItems: 'flex-end',
  },
  // シグナル色の上は、ライト/ダークどちらでも白文字で読める
  label: { color: '#FFFFFF' },
});
