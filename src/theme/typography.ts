/**
 * タイポグラフィトークン（HIG の Dynamic Type「Large（既定）」のサイズ・行送り・字間）
 * https://developer.apple.com/design/human-interface-guidelines/typography
 *
 * - 日本語・本文は LINE Seed JP、価格などの数字は Inter（src/theme/fonts.ts）。
 * - 価格・変化率など数字は必ず等幅数字（tabular-nums）にして、桁がそろうようにする。
 * - 字間は HIG の値を基準に、日本語が詰まりすぎないよう 0 以上にそろえている。
 * - RN の Text は allowFontScaling が既定で有効なので、iOS の文字サイズ設定に追従する。
 */
import { Platform, type TextStyle } from 'react-native';

/**
 * 書体は src/theme/fonts.ts（LINE Seed JP ＋ Inter を同梱）。
 * ここではフォント読み込み前やコード表示用の代替だけを持つ。
 */
export const FontFamily = {
  mono: Platform.select({
    ios: 'ui-monospace',
    web: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    default: 'monospace',
  }),
} as const;

export const FontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const satisfies Record<string, TextStyle['fontWeight']>;

type TypeStyle = Required<Pick<TextStyle, 'fontSize' | 'lineHeight' | 'letterSpacing' | 'fontWeight'>>;

/** HIG のテキストスタイル（サイズと太さは HIG、行送りと字間は日本語用に少し広げている） */
export const TextStyles = {
  largeTitle: { fontSize: 34, lineHeight: 44, letterSpacing: 0.2, fontWeight: FontWeight.bold },
  title1: { fontSize: 28, lineHeight: 36, letterSpacing: 0.2, fontWeight: FontWeight.bold },
  title2: { fontSize: 22, lineHeight: 30, letterSpacing: 0.2, fontWeight: FontWeight.bold },
  title3: { fontSize: 20, lineHeight: 28, letterSpacing: 0.2, fontWeight: FontWeight.semibold },
  headline: { fontSize: 17, lineHeight: 24, letterSpacing: 0.1, fontWeight: FontWeight.semibold },
  body: { fontSize: 17, lineHeight: 24, letterSpacing: 0.1, fontWeight: FontWeight.regular },
  callout: { fontSize: 16, lineHeight: 23, letterSpacing: 0.1, fontWeight: FontWeight.regular },
  subheadline: { fontSize: 15, lineHeight: 21, letterSpacing: 0.1, fontWeight: FontWeight.regular },
  footnote: { fontSize: 13, lineHeight: 19, letterSpacing: 0.2, fontWeight: FontWeight.regular },
  caption1: { fontSize: 12, lineHeight: 17, letterSpacing: 0.3, fontWeight: FontWeight.regular },
  caption2: { fontSize: 11, lineHeight: 15, letterSpacing: 0.3, fontWeight: FontWeight.regular },
} as const satisfies Record<string, TypeStyle>;

/**
 * 数字専用のスタイル（Robinhood / Coinbase のように価格を大きく見せる）。
 * すべて等幅数字。
 */
export const NumericStyles = {
  /** ホームの大きな数字・銘柄詳細の現在値 */
  priceHero: { fontSize: 44, lineHeight: 52, letterSpacing: -1, fontWeight: FontWeight.bold },
  /** ポートフォリオ合計・予算など */
  priceLarge: { fontSize: 28, lineHeight: 34, letterSpacing: -0.3, fontWeight: FontWeight.semibold },
  /** リスト行の価格 */
  priceRow: { fontSize: 17, lineHeight: 22, letterSpacing: -0.43, fontWeight: FontWeight.semibold },
  /** 変化率 */
  change: { fontSize: 13, lineHeight: 18, letterSpacing: -0.08, fontWeight: FontWeight.semibold },
  /** 価格ピルの中の価格 */
  pricePill: { fontSize: 15, lineHeight: 20, letterSpacing: -0.23, fontWeight: FontWeight.bold },
} as const satisfies Record<string, TypeStyle>;

export type TextVariant = keyof typeof TextStyles | keyof typeof NumericStyles;

export const TabularNums: TextStyle = { fontVariant: ['tabular-nums'] };
