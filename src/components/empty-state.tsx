import { StyleSheet, View } from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import { Text } from '@/components/text';
import { Radius, Spacing, useTheme } from '@/theme';

type EmptyStateProps = {
  symbol: SymbolViewProps['name'];
  title: string;
  message: string;
};

/** データがまだないときの表示（iOS の ContentUnavailableView に相当） */
export function EmptyState({ symbol, title, message }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.backgroundGroupedElevated }]}>
      <SymbolView name={symbol} size={40} tintColor={colors.labelTertiary} />
      <Text variant="title3" style={styles.center}>
        {title}
      </Text>
      <Text variant="subheadline" color="labelSecondary" style={styles.center}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.huge,
    paddingHorizontal: Spacing.xxl,
    borderRadius: Radius.lg,
  },
  center: { textAlign: 'center' },
});
