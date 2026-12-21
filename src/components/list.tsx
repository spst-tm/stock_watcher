import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Layout, PressedOpacity, Radius, Spacing, useTheme } from '@/theme';

type ListSectionProps = {
  header?: string;
  footer?: string;
  children: ReactNode;
};

/** iOS のインセットグループ化リスト（設定アプリと同じ見た目） */
export function ListSection({ header, footer, children }: ListSectionProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      {header ? (
        <Text variant="footnote" color="labelSecondary" style={styles.sectionHeader}>
          {header}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.backgroundGroupedElevated }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View style={[styles.separator, { backgroundColor: colors.separator }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text variant="footnote" color="labelSecondary" style={styles.sectionFooter}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

type ListRowProps = {
  title: string;
  detail?: string;
  /** 右側に置く任意の要素（detail より優先） */
  trailing?: ReactNode;
  onPress?: () => void;
};

/** 1行のリスト項目（タイトル＋右側の値） */
export function ListRow({ title, detail, trailing, onPress }: ListRowProps) {
  const content = (
    <View style={styles.row}>
      <Text variant="body" style={styles.rowTitle} numberOfLines={1}>
        {title}
      </Text>
      {trailing ?? (detail ? <Text variant="body" color="labelSecondary">{detail}</Text> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: PressedOpacity }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  sectionHeader: { paddingHorizontal: Spacing.lg, textTransform: 'uppercase' },
  sectionFooter: { paddingHorizontal: Spacing.lg },
  card: { borderRadius: Radius.lg, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg },
  row: {
    minHeight: Layout.rowMinHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowTitle: { flex: 1 },
});
