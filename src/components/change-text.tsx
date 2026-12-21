import { Text } from '@/components/text';
import { formatChangeRate } from '@/lib/format';
import { priceChangeSignal, useTheme } from '@/theme';

/** 前日比（▲ 1.23% / ▼ 0.48%）。色は上昇 / 下落の意味だけを持つ */
export function ChangeText({ rate }: { rate: number }) {
  const { colors } = useTheme();
  const { color } = priceChangeSignal(colors, rate);
  const mark = rate > 0 ? '▲ ' : rate < 0 ? '▼ ' : '';
  return (
    <Text variant="change" style={{ color }} accessibilityLabel={`前日比 ${formatChangeRate(rate)}`}>
      {mark}
      {formatChangeRate(rate, { signed: false })}
    </Text>
  );
}
