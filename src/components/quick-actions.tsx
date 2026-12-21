import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { PressedOpacity, Radius, Spacing, useTheme } from '@/theme';

export type QuickAction = {
  id: string;
  label: string;
  symbol: SymbolViewProps['name'];
  onPress?: () => void;
};

/** 4つ並びの大きめボタン（Coinbase のホームの Deposit / Receive … と同じ形） */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {actions.map((a) => (
        <Pressable
          key={a.id}
          onPress={a.onPress}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.bgElevated, borderColor: colors.line },
            pressed && { opacity: PressedOpacity },
          ]}>
          <SymbolView name={a.symbol} size={24} tintColor={colors.fg} />
          <Text variant="footnote" style={styles.label} numberOfLines={1}>
            {a.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm },
  button: {
    flex: 1,
    aspectRatio: 1.05,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  label: { fontWeight: '600' },
});
