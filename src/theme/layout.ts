/**
 * 余白・角丸・サイズ・モーションのトークン
 * 4pt グリッド。HIG の最小タップ領域 44pt を守る。
 */

export const Spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  /** カード・グループ化リスト（iOS のインセットグループと同じ） */
  lg: 12,
  xl: 16,
  /** シート上端 */
  sheet: 24,
  pill: 999,
} as const;

export const Layout = {
  /** 画面左右の余白（HIG: コンパクト幅で 16pt） */
  screenMargin: Spacing.lg,
  /** 最小タップ領域 */
  minTouchTarget: 44,
  /** リスト行の最小の高さ */
  rowMinHeight: 44,
  /** 銘柄行（2行表示）の高さ */
  instrumentRowHeight: 64,
  /** Web で広げすぎないための最大幅 */
  maxContentWidth: 680,
  /** 区切り線の太さ（RN の StyleSheet.hairlineWidth を使う箇所の目安） */
  hairline: 0.5,
} as const;

export const Motion = {
  duration: {
    fast: 150,
    base: 250,
    slow: 350,
  },
  /** Reanimated の withSpring 用。iOS 標準に近い、跳ねすぎないバネ */
  spring: { damping: 20, stiffness: 220, mass: 1 },
} as const;

/** 押したときの不透明度（iOS の標準ボタンに合わせる） */
export const PressedOpacity = 0.6;
