/**
 * 書体の読み込み（iOS / Android）— SPICA: Gen Interface JP（400 / 700 / 800）＋ Display 800 ＋ Geist Mono。
 *
 * Gen Interface JP の TTF は GitHub のリリース（v0.8.1）から取り、JIS 第1・第2水準＋かな・記号・英数に
 * 絞って（サブセット化して）assets/fonts に同梱している。ライセンスは SIL OFL 1.1（assets/fonts/GenInterfaceJP-OFL.txt）。
 *
 * カスタムフォントは iOS で fontWeight によるファイルの切り替えをしないので、太さごとに別名で登録し、
 * Text が太さ → ファミリー名に変換する。Web は fonts.web.ts（CSS で読み込む）。
 */
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import type { TextStyle } from 'react-native';

export const FontAssets = {
  GenInterfaceJP_400: require('../../assets/fonts/GenInterfaceJP-Regular.ttf'),
  GenInterfaceJP_700: require('../../assets/fonts/GenInterfaceJP-Bold.ttf'),
  GenInterfaceJP_800: require('../../assets/fonts/GenInterfaceJP-ExtraBold.ttf'),
  GenInterfaceJPDisplay_800: require('../../assets/fonts/GenInterfaceJPDisplay-ExtraBold.ttf'),
  GeistMono_400Regular,
  GeistMono_500Medium,
};

/** sans: 本文と UI / heading: 大きな見出し（Display） / mono: コード・計器ラベル。numeric は旧名（sans と同じ） */
export type FontRole = 'sans' | 'heading' | 'mono' | 'numeric';

type Weight = NonNullable<TextStyle['fontWeight']>;

export function weightNumber(weight: Weight | undefined): number {
  if (weight == null || weight === 'normal') return 400;
  if (weight === 'bold') return 700;
  const n = typeof weight === 'number' ? weight : Number.parseInt(weight, 10);
  return Number.isNaN(n) ? 400 : n;
}

/** SPICA は 400 / 700 / 800 の 3 段だけ。500・600 は 700 に寄せる */
export function spicaWeight(weight: Weight | undefined): 400 | 700 | 800 {
  const w = weightNumber(weight);
  if (w >= 800) return 800;
  if (w >= 500) return 700;
  return 400;
}

/** 役割と太さから、Text に渡す fontFamily / fontWeight を返す */
export function fontFor(role: FontRole, weight: Weight | undefined): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  if (role === 'mono') {
    return { fontFamily: weightNumber(weight) >= 500 ? 'GeistMono_500Medium' : 'GeistMono_400Regular' };
  }
  const w = spicaWeight(weight);
  if (role === 'heading' && w === 800) return { fontFamily: 'GenInterfaceJPDisplay_800' };
  return { fontFamily: `GenInterfaceJP_${w}` };
}
