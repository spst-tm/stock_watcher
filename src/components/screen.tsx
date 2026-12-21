import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { Layout, Spacing, useTheme } from '@/theme';

type ScreenProps = {
  /** 画面左上の見出し */
  title: string;
  /** 見出しの右に置くボタン（IconButton など） */
  actions?: ReactNode;
  children: ReactNode;
};

/** 全画面共通の枠。ほぼ黒の背景＋見出し行＋スクロール。Web では最大幅で中央寄せ。 */
export function Screen({ title, actions, children }: ScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scroll}>
        <View style={styles.inner}>
          <View style={styles.header}>
            <Text variant="title2" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {actions ? <View style={styles.actions}>{actions}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // 浮いているタブバーの下に隠れないだけの余白
  scroll: { paddingBottom: Layout.tabBarHeight + Spacing.huge },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Spacing.xxl,
  },
  header: {
    minHeight: Layout.minTouchTarget,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  title: { flex: 1 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
