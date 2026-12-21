import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import type { Instrument } from '@/lib/types';
import { Layout, useTheme } from '@/theme';

/** 銘柄の丸いアイコン（ロゴの代わり）。押し目の状態をリングで示す */
export function InstrumentAvatar({ instrument, ringColor }: { instrument: Instrument; ringColor?: string | null }) {
  const { colors } = useTheme();
  const label = instrument.symbol.slice(0, 4);
  return (
    <View
      style={[
        styles.avatar,
        { backgroundColor: colors.bgElevated2 },
        ringColor ? { borderColor: ringColor, borderWidth: 2 } : null,
      ]}>
      <Text variant="caption2" font="numeric" tabular style={styles.label} numberOfLines={1}>
        {label}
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
  label: { fontWeight: '700', letterSpacing: -0.2 },
});
