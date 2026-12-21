/**
 * アプリに同梱するフォント（どちらも SIL Open Font License）
 *
 * - LINE Seed JP: 日本語と本文。モダンで少し幾何学的な形。Robinhood / Coinbase の欧文書体と並べても浮かない
 * - Inter: 価格・変化率などの数字。等幅数字（tabular-nums）がきれいにそろう
 *
 * カスタムフォントは iOS / Android で fontWeight によるファイルの切り替えをしないので、
 * 太さごとに別の fontFamily 名で登録し、Text コンポーネントで太さ → ファミリー名に変換する。
 */
import { LINESeedJP_400Regular } from '@expo-google-fonts/line-seed-jp/400Regular';
import { LINESeedJP_700Bold } from '@expo-google-fonts/line-seed-jp/700Bold';
import { LINESeedJP_800ExtraBold } from '@expo-google-fonts/line-seed-jp/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import type { TextStyle } from 'react-native';

/** useFonts() に渡すマップ */
export const FontAssets = {
  LINESeedJP_400Regular,
  LINESeedJP_700Bold,
  LINESeedJP_800ExtraBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
};

export type FontRole = 'sans' | 'numeric';

type Weight = NonNullable<TextStyle['fontWeight']>;

function weightNumber(weight: Weight | undefined): number {
  if (weight == null || weight === 'normal') return 400;
  if (weight === 'bold') return 700;
  const n = typeof weight === 'number' ? weight : Number.parseInt(weight, 10);
  return Number.isNaN(n) ? 400 : n;
}

/** 役割と太さから、登録済みのファミリー名を返す */
export function fontFamilyFor(role: FontRole, weight: Weight | undefined): string {
  const w = weightNumber(weight);
  if (role === 'numeric') {
    if (w >= 700) return 'Inter_700Bold';
    if (w >= 600) return 'Inter_600SemiBold';
    if (w >= 500) return 'Inter_500Medium';
    return 'Inter_400Regular';
  }
  // LINE Seed JP は 400 / 700 / 800 の3つ。Semibold（600）は Bold に寄せる
  if (w >= 800) return 'LINESeedJP_800ExtraBold';
  if (w >= 600) return 'LINESeedJP_700Bold';
  return 'LINESeedJP_400Regular';
}
