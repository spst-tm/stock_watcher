import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ambient } from '@/components/ambient';
import { Text } from '@/components/text';
import { Layout, Space, useTheme } from '@/theme';

type ScreenProps = {
  /** ナビゲーションの見出し（SPICA .sp-ios-nav の中央） */
  title: string;
  /** 見出しの左に置くもの */
  leading?: ReactNode;
  /** 見出しの右に置くボタン（IconButton など） */
  actions?: ReactNode;
  /** 画面上部の環境光（SPICA .sp-ambient）。既定でオン */
  ambient?: boolean;
  children: ReactNode;
};

/** 全画面共通の枠。bg-100 の地＋環境光＋ 44pt のナビゲーション行＋スクロール。Web では最大幅で中央寄せ */
export function Screen({ title, leading, actions, ambient = true, children }: ScreenProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg100 }]}>
      {ambient ? <Ambient /> : null}
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.root}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scroll}>
          <View style={styles.inner}>
            <View style={styles.nav}>
              <View style={[styles.side, styles.sideLeading]}>{leading}</View>
              <Text variant="heading" accessibilityRole="header" style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              <View style={[styles.side, styles.sideTrailing]}>{actions}</View>
            </View>
            {children}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // タブバーの下に隠れないだけの余白
  scroll: { paddingBottom: Layout.tabBarHeight + Space.s12 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Space.s6,
  },
  nav: { height: Layout.minTouchTarget, flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  sideLeading: { justifyContent: 'flex-start' },
  sideTrailing: { justifyContent: 'flex-end' },
  title: { textAlign: 'center', flexShrink: 1 },
});
