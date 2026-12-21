import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/text';
import { Layout, PressedOpacity, Radius, Spacing, useTheme } from '@/theme';

/** 丸い検索欄（押すと検索画面を開く想定。今は見た目だけ） */
export function SearchField({ placeholder, onPress }: { placeholder: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel={placeholder}
      style={({ pressed }) => [
        styles.field,
        { backgroundColor: colors.bgElevated, borderColor: colors.line },
        pressed && { opacity: PressedOpacity },
      ]}>
      <SymbolView
        name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
        size={20}
        tintColor={colors.fgMuted}
      />
      <Text variant="body" color="fgMuted">
        {placeholder}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: Layout.minTouchTarget + 4,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});
