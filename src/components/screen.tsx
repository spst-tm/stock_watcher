import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { Layout, Spacing, useTheme } from '@/theme';

type ScreenProps = {
  /** 画面上部の大見出し（iOS の Large Title） */
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/** 全画面共通の枠。グループ化背景＋大見出し＋スクロール。Web では最大幅で中央寄せ。 */
export function Screen({ title, subtitle, children }: ScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.root, { backgroundColor: colors.backgroundGrouped }]}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scroll}>
        <View style={styles.inner}>
          <View style={styles.header}>
            <Text variant="largeTitle" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text variant="subheadline" color="labelSecondary">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: Spacing.huge * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Spacing.xxl,
  },
  header: { paddingTop: Spacing.sm, gap: Spacing.xxs },
});
