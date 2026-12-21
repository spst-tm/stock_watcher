import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/text';
import { Layout, PressedOpacity, Spacing, useTheme } from '@/theme';

type ListSectionProps = {
  /** セクション見出し（Robinhood の「Stocks」「Lists」のような太字） */
  title?: string;
  /** 見出しの横に「›」を出し、押せるようにする */
  onPressTitle?: () => void;
  footer?: string;
  children: ReactNode;
};

/** 背景に直接置くフラットなリスト。行の間に細い線を引く */
export function ListSection({ title, onPressTitle, footer, children }: ListSectionProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View>
      {title ? (
        <Pressable
          disabled={!onPressTitle}
          onPress={onPressTitle}
          accessibilityRole={onPressTitle ? 'button' : 'header'}
          style={({ pressed }) => [styles.titleRow, pressed && { opacity: PressedOpacity }]}>
          <Text variant="title3">{title}</Text>
          {onPressTitle ? (
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16}
              weight="semibold"
              tintColor={colors.fgMuted}
            />
          ) : null}
        </Pressable>
      ) : null}
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.line }]} /> : null}
          {row}
        </Fragment>
      ))}
      {footer ? (
        <Text variant="footnote" color="fgMuted" style={styles.footer}>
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
      {trailing ??
        (detail ? (
          <Text variant="body" color="fgMuted">
            {detail}
          </Text>
        ) : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => pressed && { opacity: PressedOpacity }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
    minHeight: Layout.minTouchTarget,
  },
  separator: { height: StyleSheet.hairlineWidth },
  footer: { paddingTop: Spacing.sm },
  row: {
    minHeight: Layout.rowMinHeight + Spacing.sm,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowTitle: { flex: 1 },
});
