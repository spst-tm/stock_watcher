/**
 * 書体の読み込み（Web）— SPICA の指定どおり CSS で読む（src/app/+html.tsx の <link>）。
 * Gen Interface JP は jsDelivr の unicode-range 分割 WOFF2 なので、使う文字の分だけ落ちてくる。
 * 太さは CSS の font-weight で選ぶので、ファミリー名は 1 つでよい。
 */
import type { TextStyle } from 'react-native';

export const FontAssets = {};

export type FontRole = 'sans' | 'heading' | 'mono' | 'numeric';

type Weight = NonNullable<TextStyle['fontWeight']>;

const SANS = '"Gen Interface JP", system-ui, -apple-system, "Hiragino Sans", sans-serif';
const HEADING = '"Gen Interface JP Display", "Gen Interface JP", system-ui, -apple-system, "Hiragino Sans", sans-serif';
const MONO = '"Geist Mono", "M PLUS 1 Code", ui-monospace, "SF Mono", monospace';

export function weightNumber(weight: Weight | undefined): number {
  if (weight == null || weight === 'normal') return 400;
  if (weight === 'bold') return 700;
  const n = typeof weight === 'number' ? weight : Number.parseInt(weight, 10);
  return Number.isNaN(n) ? 400 : n;
}

export function spicaWeight(weight: Weight | undefined): 400 | 700 | 800 {
  const w = weightNumber(weight);
  if (w >= 800) return 800;
  if (w >= 500) return 700;
  return 400;
}

export function fontFor(role: FontRole, weight: Weight | undefined): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  if (role === 'mono') return { fontFamily: MONO, fontWeight: weightNumber(weight) >= 500 ? '500' : '400' };
  const w = spicaWeight(weight);
  return { fontFamily: role === 'heading' && w === 800 ? HEADING : SANS, fontWeight: String(w) as TextStyle['fontWeight'] };
}
