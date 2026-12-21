import { Text } from '@/components/text';
import { formatChangeRate } from '@/lib/format';
import { priceChangeSignal, useTheme } from '@/theme';

/** 前日比（SPICA .sp-change: +1.23% / −0.48%）。色は上昇 / 下落の意味だけ。符号があるので色だけに頼らない */
export function ChangeText({ rate }: { rate: number }) {
  const { colors } = useTheme();
  const { color } = priceChangeSignal(colors, rate);
  return (
    <Text variant="change" style={{ color }} accessibilityLabel={`前日比 ${formatChangeRate(rate)}`}>
      {formatChangeRate(rate)}
    </Text>
  );
}
