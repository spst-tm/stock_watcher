/**
 * カラートークン
 *
 * 見た目の参考: Robinhood / Coinbase（ダーク基調、ほぼ黒の背景、鮮やかなシグナル色）。
 * 構造の参考: Coinbase Design System（fg / bg / line の役割別トークン、背景は段階的に明るくして重なりを表す）。
 * 振る舞いの土台: Apple HIG（ライト / ダーク、コントラスト、システムフォント）。
 *
 * 方針: 色は「意味」にだけ使う。
 *   - 有彩色は シグナル色（上昇・下落・押し目到達・押し目接近）と、操作色（accent）だけ。
 *   - 背景・文字・区切り線はグレースケール。数字を主役にする。
 *   - 既定はダーク（DefaultScheme）。ライトも同じトークン名で用意してある。
 */

const dark = {
  // 背景（重なるほど明るくなる）
  bg: '#0A0B0D', // 画面
  bgElevated: '#141519', // カード・リスト
  bgElevated2: '#1E2025', // カードの中のボタン・検索欄・タブバー
  bgElevated3: '#2A2D33', // 押下中・選択中
  bgOverlay: 'rgba(0, 0, 0, 0.6)',

  // 文字
  fg: '#FFFFFF',
  fgMuted: '#8A919E', // 補足（コード・株数・日付）
  fgSubtle: '#5B616E', // さらに弱い補足・未設定
  fgOnColor: '#0A0B0D', // シグナル色・accent の塗りの上に置く文字

  // 線
  line: 'rgba(138, 145, 158, 0.16)',
  lineHeavy: 'rgba(138, 145, 158, 0.4)',

  // 操作色（ボタン・リンク・選択中のタブ）
  accent: '#2BD9FE',
  accentWash: 'rgba(43, 217, 254, 0.14)',

  // シグナル色（意味を持つ色。これ以外の用途に使わない）
  gain: '#00D26A', // 上昇
  gainWash: 'rgba(0, 210, 106, 0.14)',
  loss: '#FF5A1F', // 下落
  lossWash: 'rgba(255, 90, 31, 0.14)',
  dipReached: '#B48CFF', // 押し目に到達（買い場）
  dipReachedWash: 'rgba(180, 140, 255, 0.16)',
  dipNear: '#FFC53D', // 押し目に接近
  dipNearWash: 'rgba(255, 197, 61, 0.14)',
  neutral: '#8A919E', // 変化なし・データなし
} as const;

const light: { [K in keyof typeof dark]: string } = {
  bg: '#FFFFFF',
  bgElevated: '#F7F8F9',
  bgElevated2: '#EEF0F3',
  bgElevated3: '#DEE1E7',
  bgOverlay: 'rgba(10, 11, 13, 0.33)',

  fg: '#0A0B0D',
  fgMuted: '#5B616E',
  fgSubtle: '#9AA0AB',
  fgOnColor: '#FFFFFF',

  line: 'rgba(91, 97, 110, 0.16)',
  lineHeavy: 'rgba(91, 97, 110, 0.4)',

  accent: '#0067C7',
  accentWash: 'rgba(0, 103, 199, 0.1)',

  gain: '#00A651',
  gainWash: 'rgba(0, 166, 81, 0.1)',
  loss: '#E5450F',
  lossWash: 'rgba(229, 69, 15, 0.1)',
  dipReached: '#7A4DE0',
  dipReachedWash: 'rgba(122, 77, 224, 0.1)',
  dipNear: '#B57A00',
  dipNearWash: 'rgba(181, 122, 0, 0.12)',
  neutral: '#5B616E',
};

export const Colors = { light, dark } as const;

export type ColorScheme = keyof typeof Colors;
export type ColorToken = keyof typeof dark;
export type Palette = { [K in ColorToken]: string };

/**
 * 既定の外観。参考 UI（Robinhood / Coinbase）に合わせてダーク固定で始める。
 * 'system' にすると OS の設定（ライト / ダーク）に従う。
 */
export const DefaultAppearance: 'dark' | 'light' | 'system' = 'dark';

/**
 * 値動きの色の慣習。
 * - 'greenUp': 上昇=緑 / 下落=赤橙（米国式。Robinhood / Coinbase と同じ。既定）
 * - 'redUp'  : 上昇=赤橙 / 下落=緑（日本の一部の証券アプリの慣習）
 */
export type PriceColorConvention = 'greenUp' | 'redUp';

export type Signal = { color: string; wash: string };

export function priceChangeSignal(
  palette: Palette,
  change: number,
  convention: PriceColorConvention = 'greenUp',
): Signal {
  if (change === 0 || Number.isNaN(change)) return { color: palette.neutral, wash: palette.bgElevated2 };
  const gain = { color: palette.gain, wash: palette.gainWash };
  const loss = { color: palette.loss, wash: palette.lossWash };
  const up = change > 0;
  if (convention === 'redUp') return up ? loss : gain;
  return up ? gain : loss;
}
