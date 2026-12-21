import { View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';

import { Layout, priceChangeSignal, useTheme } from '@/theme';

type SparklineProps = {
  /** 古い順の終値。先頭を前日終値として点線を引く */
  values: number[];
  width?: number;
  height?: number;
};

/** 小さな折れ線（SPICA .sp-sparkline: 64×24、線 1.5、上昇 success / 下落 danger）。点線は前日終値 */
export function Sparkline({
  values,
  width = Layout.sparkline.width,
  height = Layout.sparkline.height,
}: SparklineProps) {
  const { colors } = useTheme();
  if (values.length < 2) return null;

  const base = values[0];
  const last = values[values.length - 1];
  const { color } = priceChangeSignal(colors, last - base);

  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = 2;
  const range = max - min || 1;
  const x = (i: number) => (i / (values.length - 1)) * width;
  const y = (v: number) => pad + (1 - (v - min) / range) * (height - pad * 2);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  return (
    // 装飾なので読み上げ対象から外す（Svg に直接付けると Web で DOM 属性になるので View で包む）
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <Line x1={0} x2={width} y1={y(base)} y2={y(base)} stroke={colors.line} strokeWidth={1} strokeDasharray="2 3" />
        <Polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
