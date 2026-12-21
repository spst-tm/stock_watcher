import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Radius, Space, useTheme } from '@/theme';

/** color: ラベルの前に小さな丸を出す（リストの目印の色） */
type Chip = { id: string; label: string; color?: string | null };

type ChipsProps = {
  items: Chip[];
  selectedId: string;
  onSelect: (id: string) => void;
};

/** SPICA .sp-chips / .sp-chip: 高さ 32、fill-subtle、選んだものは inverse（白地に黒文字） */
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
            hitSlop={6}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: selected ? colors.inverse : pressed ? colors.fillStrong : colors.fillSubtle },
              pressed && { transform: [{ scale: 0.96 }] },
            ]}>
            {item.color ? <View style={[styles.dot, { backgroundColor: item.color }]} /> : null}
            <Text variant="label" style={[styles.label, { color: selected ? colors.onInverse : colors.fg, fontWeight: selected ? '700' : '400' }]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Space.s2 },
  chip: {
    height: 32,
    paddingHorizontal: Space.s3,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
  },
  dot: { width: 8, height: 8, borderRadius: Radius.full },
  label: { fontSize: 13, lineHeight: 20 },
});
