import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import type { Instrument } from '@/lib/types';
import { Layout, useTheme } from '@/theme';

/**
 * 銘柄の丸いアイコン（SPICA .sp-avatar）。ロゴの代わりにコードの頭 4 文字。
 * 押し目に到達 = primary、接近 = warning のリングで示す。
 */
export function InstrumentAvatar({ instrument, ringColor }: { instrument: Instrument; ringColor?: string | null }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.avatar,
        { backgroundColor: colors.fillStrong },
        ringColor ? { borderColor: ringColor, borderWidth: 2 } : null,
      ]}>
      <Text variant="caption" tabular style={styles.label} numberOfLines={1}>
        {instrument.symbol.slice(0, 4)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: Layout.avatar,
    height: Layout.avatar,
    borderRadius: Layout.avatar / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontWeight: '700', fontSize: 12, lineHeight: 16 },
});
