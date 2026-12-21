import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Text } from '@/components/text';
import { Layout, PressedOpacity, Radius, Spacing, useTheme } from '@/theme';

type Chip = { id: string; label: string };

type ChipsProps = {
  items: Chip[];
  selectedId: string;
  onSelect: (id: string) => void;
};

/** 横に並ぶ選択チップ（リストの切り替え・期間 1D/1W/1M など） */
export function Chips({ items, selectedId, onSelect }: ChipsProps) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((item) => {
        const selected = item.id === selectedId;
        return (
          <Pressable
            key={item.id}
            onPress={() => onSelect(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: selected ? colors.fg : colors.bgElevated2 },
              pressed && { opacity: PressedOpacity },
            ]}>
            <Text variant="subheadline" style={{ color: selected ? colors.bg : colors.fg, fontWeight: '600' }}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.sm },
  chip: {
    minHeight: Layout.minTouchTarget - 8,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
});
