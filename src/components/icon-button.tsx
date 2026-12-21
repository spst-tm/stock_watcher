import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { Layout, PressedOpacity, useTheme } from '@/theme';

type IconButtonProps = {
  symbol: SymbolViewProps['name'];
  /** 読み上げ用のラベル（アイコンだけのボタンなので必須） */
  label: string;
  onPress?: () => void;
};

/** 見出し行に置く丸いアイコンボタン（44pt のタップ領域） */
export function IconButton({ symbol, label, onPress }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.button, pressed && { opacity: PressedOpacity }]}>
      <SymbolView name={symbol} size={24} tintColor={colors.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
