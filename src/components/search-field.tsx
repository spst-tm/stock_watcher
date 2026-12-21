import { Search } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/text';
import { Radius, Size, Space, useTheme } from '@/theme';

/** 検索欄（SPICA .sp-search: 高さ 40、surface、line-strong の枠、radius-md）。押すと検索画面を開く想定 */
export function SearchField({ placeholder, onPress }: { placeholder: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel={placeholder}
      style={({ pressed }) => [
        styles.field,
        { backgroundColor: colors.surface, borderColor: pressed ? colors.fgMuted : colors.lineStrong },
      ]}>
      <Search size={Size.iconSm} color={colors.fgMuted} strokeWidth={1.5} />
      <Text variant="bodySm" color="fgMuted">
        {placeholder}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    height: Size.targetMin,
    paddingHorizontal: Space.s3,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
  },
});
