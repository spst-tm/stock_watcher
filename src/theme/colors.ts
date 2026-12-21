/**
 * カラートークン — SPICA（https://github.com/spst-tm/design-system）が正。
 *
 * 値はすべて @spst-tm/spica の tokens から読む。ここで hex を書かない。
 * SPICA の意味トークン（kebab-case）を camelCase にしたものと、
 * このアプリ固有の「意味の別名」（上昇・下落・押し目）を持つ。
 *
 * SPICA のルール（docs/foundations/color.md）:
 * - アプリはダーク専用。
 * - UI は白黒とスピカブルー 1 色で静かに。primary の塗りは 1 画面に 1 つ。
 * - 文字のグレーは fg → fgMuted の 2 段まで。
 * - 線と面は半透明（line / fillSubtle / fillStrong）。
 * - Spica Glow は AI と達成の瞬間だけ。表現色（spark-*）は UI の状態に使わない。
 */
import { tokens } from '@spst-tm/spica';

type Kebab = keyof (typeof tokens.color)['dark'];
type CamelCase<S extends string> = S extends `${infer H}-${infer T}` ? `${H}${Capitalize<CamelCase<T>>}` : S;
type SpicaColors = { [K in Kebab as CamelCase<K>]: string };

function camel(theme: 'light' | 'dark'): SpicaColors {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tokens.color[theme])) {
    out[k.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())] = v;
  }
  return out as SpicaColors;
}

function build(theme: 'light' | 'dark') {
  const c = camel(theme);
  const p = tokens.palette[theme];
  return {
    ...c,

    // --- このアプリの意味の別名（値は SPICA の意味トークン） ---
    /** 上昇 */
    gain: c.success,
    gainWash: c.successWash,
    /** 下落 */
    loss: c.danger,
    lossWash: c.dangerWash,
    /** 押し目に到達（買い場）。いちばん大事な知らせなので主役の色 */
    dipReached: c.primary,
    dipReachedWash: c.primaryWash,
    /** 押し目に接近（3% 以内） */
    dipNear: c.warning,
    dipNearWash: c.warningWash,
    /** 変化なし・データなし */
    neutral: c.fgMuted,

    // --- 旧名（PR #7 初版の名前）。新しいコードでは右側の SPICA 名を使う ---
    /** @deprecated bg100 */
    bg: c.bg100,
    /** @deprecated surface */
    bgElevated: c.surface,
    /** @deprecated 不透明な面が要るとき（タブバーの代替など）。基本は fillSubtle / fillStrong */
    bgElevated2: p['gray-4'],
    /** @deprecated 押下・選択中。基本は fillStrong */
    bgElevated3: p['gray-6'],
    /** @deprecated scrim */
    bgOverlay: c.scrim,
    /** @deprecated SPICA は文字のグレーを 2 段まで。fgMuted を使う */
    fgSubtle: c.fgMuted,
    /** @deprecated onPrimary */
    fgOnColor: c.onPrimary,
    /** @deprecated lineStrong */
    lineHeavy: c.lineStrong,
    /** @deprecated primary */
    accent: c.primary,
    /** @deprecated primaryWash */
    accentWash: c.primaryWash,
  };
}

export const Colors = { light: build('light'), dark: build('dark') } as const;

export type ColorScheme = keyof typeof Colors;
export type Palette = ReturnType<typeof build>;
export type ColorToken = keyof Palette;

/** Spica Glow の 3 色（AI と達成の瞬間だけ） */
export const GlowColors = {
  dark: [tokens.color.dark['glow-1'], tokens.color.dark['glow-2'], tokens.color.dark['glow-3']],
  light: [tokens.color.light['glow-1'], tokens.color.light['glow-2'], tokens.color.light['glow-3']],
} as const;

/**
 * リストの目印の色（SPICA の表現色 spark-*）。状態ではなく「どのリストか」を見分けるためだけに使う。
 * 上昇・下落と取り違えないよう、赤と緑は入れない。
 */
export const ListColorNames = ['orange', 'yellow', 'lime', 'cyan', 'blue', 'violet', 'pink'] as const;
export type ListColorName = (typeof ListColorNames)[number];
export const ListColors: Record<ListColorName, string> = Object.fromEntries(
  ListColorNames.map((n) => [n, tokens.expressive[`spark-${n}`].value]),
) as Record<ListColorName, string>;
export const ListColorLabel: Record<ListColorName, string> = {
  orange: 'オレンジ',
  yellow: '黄',
  lime: 'ライム',
  cyan: '水色',
  blue: '青',
  violet: '紫',
  pink: 'ピンク',
};

/**
 * 押し目の段（Depth Lv.1 → 5）の色。浅い段は寒色、深い段ほど暖色（水色 → 青 → 紫 → ピンク → オレンジ）。SPICA の表現色 spark-*。
 * 到達・接近の状態色（primary / warning）とは別に、「どの段か」を見分けるためだけに使う。
 */
export const DipStepColors: readonly string[] = [
  tokens.expressive['spark-cyan'].value,
  tokens.expressive['spark-blue'].value,
  tokens.expressive['spark-violet'].value,
  tokens.expressive['spark-pink'].value,
  tokens.expressive['spark-orange'].value,
];

export function dipStepColor(step: number): string {
  return DipStepColors[Math.min(step, DipStepColors.length) - 1] ?? DipStepColors[0];
}

/** SPICA: iOS / Web アプリはダーク専用 */
export const DefaultAppearance: 'dark' | 'light' | 'system' = 'dark';

/**
 * 値動きの色の慣習。
 * - 'greenUp': 上昇=success（緑） / 下落=danger（赤）。既定
 * - 'redUp'  : 上昇=赤 / 下落=緑（日本の一部の証券アプリの慣習）
 */
export type PriceColorConvention = 'greenUp' | 'redUp';

export type Signal = { color: string; wash: string };

export function priceChangeSignal(
  palette: Palette,
  change: number,
  convention: PriceColorConvention = 'greenUp',
): Signal {
  if (change === 0 || Number.isNaN(change)) return { color: palette.fgMuted, wash: palette.fillSubtle };
  const gain = { color: palette.gain, wash: palette.gainWash };
  const loss = { color: palette.loss, wash: palette.lossWash };
  const up = change > 0;
  if (convention === 'redUp') return up ? loss : gain;
  return up ? gain : loss;
}

/** Depth Level の色を薄く敷いた面（バッジの背景） */
export function dipStepWash(step: number): string {
  return `${dipStepColor(step)}26`;
}
