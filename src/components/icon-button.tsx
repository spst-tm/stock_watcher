import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconSource } from '@/components/icon';
import { Layout, PressedOpacity, Radius, Size, useTheme } from '@/theme';

type IconButtonProps = IconSource & {
  /** 読み上げ用のラベル（アイコンだけのボタンなので必須） */
  label: string;
  onPress?: () => void;
};

/** 見出し行のアイコンボタン（SPICA .sp-button--ghost --icon。押せる範囲 44） */
export function IconButton({ label, onPress, ...icon }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: colors.fillSubtle, opacity: PressedOpacity }]}>
      <Icon {...(icon as IconSource)} size={Size.iconMd} color={colors.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: Layout.minTouchTarget,
    height: Layout.minTouchTarget,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
