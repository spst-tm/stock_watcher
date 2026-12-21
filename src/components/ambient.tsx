import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GlowColors, useTheme } from '@/theme';

/**
 * 環境光（SPICA .sp-ambient / gradient-ambient）。画面上部に glow-1..3 を薄く敷く。
 * ガラスや内容の後ろに置く光で、Glow（強い光）とは別物。
 */
export function Ambient() {
  const { scheme } = useTheme();
  const [g1, g2, g3] = GlowColors[scheme];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="a1" cx="15%" cy="0%" rx="60%" ry="35%" fx="15%" fy="0%">
            <Stop offset="0" stopColor={g1} stopOpacity={0.22} />
            <Stop offset="1" stopColor={g1} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="a2" cx="90%" cy="8%" rx="50%" ry="28%" fx="90%" fy="8%">
            <Stop offset="0" stopColor={g2} stopOpacity={0.18} />
            <Stop offset="1" stopColor={g2} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="a3" cx="60%" cy="100%" rx="60%" ry="30%" fx="60%" fy="100%">
            <Stop offset="0" stopColor={g3} stopOpacity={0.1} />
            <Stop offset="1" stopColor={g3} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#a1)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#a2)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#a3)" />
      </Svg>
    </View>
  );
}
