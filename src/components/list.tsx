import { ChevronRight } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/text';
import { Layout, PressedOpacity, Radius, Size, Space, useTheme } from '@/theme';

type ListSectionProps = {
  /** セクション見出し（heading） */
  title?: string;
  /** 見出しの右に置く小さな補足（「6 銘柄」「7 日間」など） */
  meta?: string;
  /** 見出しの右に置く操作（並び替えなど。meta より優先） */
  trailing?: ReactNode;
  /** 見出しを押せるようにする（右に › を出す） */
  onPressTitle?: () => void;
  footer?: string;
  children: ReactNode;
};

/** SPICA の iOS グループ（.sp-ios-group）: surface の角丸カードに行を並べ、行の間に line を引く */
export function ListSection({ title, meta, trailing, onPressTitle, footer, children }: ListSectionProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.titleRow}>
          <Pressable
            disabled={!onPressTitle}
            onPress={onPressTitle}
            accessibilityRole={onPressTitle ? 'button' : 'header'}
            style={({ pressed }) => [styles.titlePress, pressed && { opacity: PressedOpacity }]}>
            <Text variant="heading">{title}</Text>
            {onPressTitle ? <ChevronRight size={Size.iconSm} color={colors.fgMuted} strokeWidth={1.5} /> : null}
          </Pressable>
          {trailing ??
            (meta ? (
              <Text variant="caption" color="fgMuted">
                {meta}
              </Text>
            ) : null)}
        </View>
      ) : null}
      {rows.length > 0 ? (
        <View style={[styles.group, { backgroundColor: colors.surface }]}>
          {rows.map((row, i) => (
            <Fragment key={i}>
              {i > 0 ? <View style={[styles.separator, { backgroundColor: colors.line }]} /> : null}
              {row}
            </Fragment>
          ))}
        </View>
      ) : null}
      {footer ? (
        <Text variant="caption" color="fgMuted" style={styles.footer}>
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

/** 1行のリスト項目（タイトル＋右側の値）。.sp-list__item */
export function ListRow({ title, detail, trailing, onPress }: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <View style={styles.row}>
      <Text variant="body" style={styles.rowTitle} numberOfLines={1}>
        {title}
      </Text>
      {trailing ??
        (detail ? (
          <Text variant="bodySm" color="fgMuted">
            {detail}
          </Text>
        ) : null)}
      {onPress && !trailing ? <ChevronRight size={Size.iconSm} color={colors.fgMuted} strokeWidth={1.5} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => pressed && { backgroundColor: colors.fillSubtle }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Space.s2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: Layout.minTouchTarget - Space.s2 },
  titlePress: { flexDirection: 'row', alignItems: 'center', gap: Space.s1 },
  group: { borderRadius: Radius.lg, overflow: 'hidden' },
  separator: { height: Layout.hairline, marginLeft: Space.s4 },
  footer: { paddingHorizontal: Space.s1 },
  row: {
    minHeight: 56,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  rowTitle: { flex: 1 },
});
