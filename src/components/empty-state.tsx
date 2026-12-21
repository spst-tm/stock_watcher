import { StyleSheet, View } from 'react-native';

import { Icon, type IconSource } from '@/components/icon';
import { Text } from '@/components/text';
import { Radius, Size, Space, useTheme } from '@/theme';

type EmptyStateProps = IconSource & {
  title: string;
  message: string;
};

/** データがまだないときの表示（SPICA .sp-empty） */
export function EmptyState({ title, message, ...icon }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={[styles.art, { backgroundColor: colors.fillSubtle }]}>
        <Icon {...(icon as IconSource)} size={Size.iconLg} color={colors.fgMuted} />
      </View>
      <Text variant="heading" style={styles.center}>
        {title}
      </Text>
      <Text variant="bodySm" color="fgMuted" style={[styles.center, styles.body]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: Space.s3, paddingVertical: Space.s12, paddingHorizontal: Space.s6 },
  art: { width: 64, height: 64, borderRadius: Radius.xl, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  body: { maxWidth: 320 },
});
