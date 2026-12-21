/**
 * カラートークン（Apple HIG のシステムカラーがベース）
 *
 * 方針: 色は「意味」にだけ使う。
 *   - 上昇 / 下落 / 押し目到達 / 押し目接近 の4つのシグナル色と、操作できる要素の tint だけが有彩色。
 *   - それ以外（背景・文字・区切り線）は HIG のグレースケールをそのまま使い、数字を主役にする。
 *
 * 値は iOS の UIColor（Light / Dark）に合わせている。
 * https://developer.apple.com/design/human-interface-guidelines/color
 */

/** HIG のシステムカラー（Light / Dark） */
export const SystemColors = {
  light: {
    blue: '#007AFF',
    green: '#34C759',
    red: '#FF3B30',
    orange: '#FF9500',
    yellow: '#FFCC00',
    indigo: '#5856D6',
    teal: '#30B0C7',
    gray: '#8E8E93',
  },
  dark: {
    blue: '#0A84FF',
    green: '#30D158',
    red: '#FF453A',
    orange: '#FF9F0A',
    yellow: '#FFD60A',
    indigo: '#5E5CE6',
    teal: '#40CBE0',
    gray: '#8E8E93',
  },
} as const;

const light = {
  // 背景（グループ化リスト = 設定アプリと同じ構造を基本にする）
  background: '#FFFFFF', // systemBackground
  backgroundSecondary: '#F2F2F7', // secondarySystemBackground
  backgroundTertiary: '#FFFFFF', // tertiarySystemBackground
  backgroundGrouped: '#F2F2F7', // systemGroupedBackground
  backgroundGroupedElevated: '#FFFFFF', // secondarySystemGroupedBackground

  // 文字
  label: '#000000',
  labelSecondary: 'rgba(60, 60, 67, 0.6)',
  labelTertiary: 'rgba(60, 60, 67, 0.3)',
  labelQuaternary: 'rgba(60, 60, 67, 0.18)',

  // 塗り・区切り線
  fill: 'rgba(120, 120, 128, 0.2)',
  fillSecondary: 'rgba(120, 120, 128, 0.16)',
  fillTertiary: 'rgba(118, 118, 128, 0.12)',
  separator: 'rgba(60, 60, 67, 0.29)',
  separatorOpaque: '#C6C6C8',

  // 操作色（ボタン・リンク・選択中のタブ）
  tint: SystemColors.light.blue,

  // シグナル色（意味を持つ色。これ以外の用途に使わない）
  gain: SystemColors.light.green, // 上昇
  loss: SystemColors.light.red, // 下落
  dipReached: SystemColors.light.orange, // 押し目に到達
  dipNear: SystemColors.light.yellow, // 押し目に接近
  dipLine: SystemColors.light.indigo, // チャート上の押し目ライン
  neutral: SystemColors.light.gray, // 変化なし・データなし
} as const;

const dark: { [K in keyof typeof light]: string } = {
  background: '#000000',
  backgroundSecondary: '#1C1C1E',
  backgroundTertiary: '#2C2C2E',
  backgroundGrouped: '#000000',
  backgroundGroupedElevated: '#1C1C1E',

  label: '#FFFFFF',
  labelSecondary: 'rgba(235, 235, 245, 0.6)',
  labelTertiary: 'rgba(235, 235, 245, 0.3)',
  labelQuaternary: 'rgba(235, 235, 245, 0.16)',

  fill: 'rgba(120, 120, 128, 0.36)',
  fillSecondary: 'rgba(120, 120, 128, 0.32)',
  fillTertiary: 'rgba(118, 118, 128, 0.24)',
  separator: 'rgba(84, 84, 88, 0.65)',
  separatorOpaque: '#38383A',

  tint: SystemColors.dark.blue,

  gain: SystemColors.dark.green,
  loss: SystemColors.dark.red,
  dipReached: SystemColors.dark.orange,
  dipNear: SystemColors.dark.yellow,
  dipLine: SystemColors.dark.indigo,
  neutral: SystemColors.dark.gray,
};

export const Colors = { light, dark } as const;

export type ColorScheme = keyof typeof Colors;
export type ColorToken = keyof typeof light;
export type Palette = { [K in ColorToken]: string };

/**
 * 値動きの色の慣習。
 * - 'greenUp': 上昇=緑 / 下落=赤（米国式。Robinhood / Coinbase と同じ。既定）
 * - 'redUp'  : 上昇=赤 / 下落=緑（日本の一部の証券アプリの慣習）
 * 設定画面で切り替えられるようにする想定。
 */
export type PriceColorConvention = 'greenUp' | 'redUp';

export function priceChangeColor(
  palette: Palette,
  change: number,
  convention: PriceColorConvention = 'greenUp',
): string {
  if (change === 0 || Number.isNaN(change)) return palette.neutral;
  const up = change > 0;
  if (convention === 'redUp') return up ? palette.loss : palette.gain;
  return up ? palette.gain : palette.loss;
}
