import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconSource } from '@/components/icon';
import { Text } from '@/components/text';
import { Size, Space, useTheme } from '@/theme';

export type QuickAction = IconSource & {
  id: string;
  label: string;
  /** 主役（primary の丸）にする。SPICA: primary の塗りは 1 画面に 1 つ */
  primary?: boolean;
  onPress?: () => void;
};

/** SPICA .sp-actions-row: 52 の丸いボタン＋ラベル。主役 1 つだけ primary、ほかは fill-strong */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {actions.map(({ id, label, primary, onPress, ...icon }) => (
        <Pressable
          key={id}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={styles.action}>
          {({ pressed }) => (
            <>
              <View
                style={[
                  styles.circle,
                  { backgroundColor: primary ? colors.primary : colors.fillStrong },
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}>
                <Icon {...(icon as IconSource)} size={Size.iconMd} color={primary ? colors.onPrimary : colors.fg} />
              </View>
              <Text variant="caption" style={styles.label} numberOfLines={1}>
                {label}
              </Text>
            </>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Space.s2 },
  action: { flex: 1, alignItems: 'center', gap: Space.s2 },
  circle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '700', lineHeight: 16 },
});
