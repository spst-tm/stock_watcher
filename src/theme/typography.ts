/**
 * タイポグラフィ — SPICA が正（docs/foundations/typography.md）。
 *
 * - 書体は Gen Interface JP（400 / 700 / 800 だけ）と Geist Mono。大きな見出し（display・headline）は Gen Interface JP Display。
 * - 本文 16 を基準に 1.5 倍（16 → 24 → 36 → 56）。行送りは 4 の倍数。
 * - 数字は tabular-nums。12px 未満は使わない。
 * - iOS では allowFontScaling（既定で有効）で文字サイズの設定に追従する。
 */
import { tokens } from '@spst-tm/spica';
import type { TextStyle } from 'react-native';

import type { FontRole } from './fonts';

const px = (v: string) => Number.parseFloat(v);

type Kebab = keyof typeof tokens.typography;

export type TypeStyle = {
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontWeight: NonNullable<TextStyle['fontWeight']>;
  role: FontRole;
  uppercase?: boolean;
};

function fromSpica(name: Kebab): TypeStyle {
  const t = tokens.typography[name];
  const size = px(t.fontSize);
  const ls = t.letterSpacing ? (t.letterSpacing.endsWith('em') ? px(t.letterSpacing) * size : px(t.letterSpacing)) : 0;
  const family = t.fontFamily;
  const role: FontRole = family.startsWith('"Geist Mono"')
    ? 'mono'
    : family.startsWith('"Gen Interface JP Display"')
      ? 'heading'
      : 'sans';
  return {
    fontSize: size,
    lineHeight: px(t.lineHeight),
    letterSpacing: Math.round(ls * 100) / 100,
    fontWeight: String(t.fontWeight) as TypeStyle['fontWeight'],
    role,
    uppercase: t.textTransform === 'uppercase',
  };
}

/** SPICA の 10 スタイル */
export const SpicaTextStyles = {
  display: fromSpica('display'),
  headline: fromSpica('headline'),
  title: fromSpica('title'),
  heading: fromSpica('heading'),
  body: fromSpica('body'),
  bodySm: fromSpica('body-sm'),
  label: fromSpica('label'),
  caption: fromSpica('caption'),
  code: fromSpica('code'),
  meta: fromSpica('meta'),
} as const;

const S = SpicaTextStyles;

/**
 * 旧名（PR #7 初版の HIG 名）→ SPICA のスタイル。新しいコードでは SPICA 名を使う。
 * 注意: `headline` は SPICA の 36px 見出しになった。行の見出しには `heading` を使う。
 */
export const LegacyTextStyles = {
  /** @deprecated headline */
  largeTitle: S.headline,
  /** @deprecated title */
  title1: S.title,
  /** @deprecated title */
  title2: S.title,
  /** @deprecated heading */
  title3: S.heading,
  /** @deprecated body */
  callout: S.body,
  /** @deprecated bodySm */
  subheadline: S.bodySm,
  /** @deprecated caption */
  footnote: S.caption,
  /** @deprecated caption */
  caption1: S.caption,
  /** @deprecated caption */
  caption2: S.caption,
} as const;

export const TextStyles = { ...S, ...LegacyTextStyles } as const;

/**
 * 数字専用（すべて等幅数字）。
 * 太さはアプリ側で SPICA の部品 CSS より一段軽くしている：一覧は数字が縦に並ぶので、
 * 全部を 700/800 にすると画面が重くなる。大きな数字だけ 700、一覧の数字は 400。
 */
export const NumericStyles = {
  /** ホームの大きな数字・銘柄詳細の現在値（.sp-price-tag--lg） */
  priceHero: { fontSize: 40, lineHeight: 48, letterSpacing: -1.2, fontWeight: '700', role: 'sans' },
  /** 統計の値（.sp-stat__value） */
  priceLarge: { fontSize: 32, lineHeight: 40, letterSpacing: -0.64, fontWeight: '700', role: 'sans' },
  /** リストの価格（.sp-price-tag） */
  priceRow: { fontSize: 16, lineHeight: 24, letterSpacing: -0.16, fontWeight: '400', role: 'sans' },
  /** 価格ピルの中 */
  pricePill: { fontSize: 14, lineHeight: 20, letterSpacing: 0, fontWeight: '400', role: 'sans' },
  /** 変化率（.sp-change） */
  change: { fontSize: 13, lineHeight: 20, letterSpacing: 0, fontWeight: '400', role: 'sans' },
} as const satisfies Record<string, TypeStyle>;

export type TextVariant = keyof typeof TextStyles | keyof typeof NumericStyles;

export const TabularNums: TextStyle = { fontVariant: ['tabular-nums'] };
