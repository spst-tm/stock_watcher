/**
 * 余白・角丸・サイズ・モーション — SPICA が正（@spst-tm/spica の tokens から読む）。
 * 4px 格子。押せる範囲は 44 以上。
 */
import { tokens } from '@spst-tm/spica';

const px = (v: string) => Number.parseFloat(v);

function sizeOf(v: string | { default: string }) {
  return px(typeof v === 'string' ? v : v.default);
}

/** SPICA の space-1..24 */
export const Space = {
  s1: px(tokens.spacing['space-1']),
  s2: px(tokens.spacing['space-2']),
  s3: px(tokens.spacing['space-3']),
  s4: px(tokens.spacing['space-4']),
  s5: px(tokens.spacing['space-5']),
  s6: px(tokens.spacing['space-6']),
  s8: px(tokens.spacing['space-8']),
  s12: px(tokens.spacing['space-12']),
  s16: px(tokens.spacing['space-16']),
  s24: px(tokens.spacing['space-24']),
} as const;

/** 旧名。値は SPICA の格子に合わせてある（xxs は 4px 格子に乗せて 4） */
export const Spacing = {
  none: 0,
  xxs: Space.s1,
  xs: Space.s1,
  sm: Space.s2,
  md: Space.s3,
  lg: Space.s4,
  xl: Space.s5,
  xxl: Space.s6,
  xxxl: Space.s8,
  huge: Space.s12,
} as const;

/** SPICA の radius-*（入れ子では内側を一段小さく） */
export const Radius = {
  xs: px(tokens.radius['radius-xs']),
  sm: px(tokens.radius['radius-sm']),
  md: px(tokens.radius['radius-md']),
  lg: px(tokens.radius['radius-lg']),
  xl: px(tokens.radius['radius-xl']),
  full: 9999,
  /** @deprecated full */
  pill: 9999,
  /** @deprecated xl */
  sheet: px(tokens.radius['radius-xl']),
} as const;

export const Size = {
  controlSm: sizeOf(tokens.size['control-sm']),
  controlMd: sizeOf(tokens.size['control-md']),
  controlLg: sizeOf(tokens.size['control-lg']),
  targetMin: sizeOf(tokens.size['target-min']),
  iconSm: sizeOf(tokens.size['icon-sm']),
  iconMd: sizeOf(tokens.size['icon-md']),
  iconLg: sizeOf(tokens.size['icon-lg']),
} as const;

export const Layout = {
  /** 画面左右の余白 */
  screenMargin: Space.s4,
  /** 最小タップ領域 */
  minTouchTarget: Size.targetMin,
  /** リスト行の最小の高さ */
  rowMinHeight: Size.targetMin,
  /** 銘柄行の高さ */
  instrumentRowHeight: 72,
  /** 銘柄アイコン（SPICA の avatar 標準 40） */
  avatar: Size.controlMd,
  /** 行のスパークライン（SPICA .sp-sparkline と同じ 64×24） */
  sparkline: { width: 64, height: 24 },
  /** タブバーの高さ（下端の安全領域は別） */
  tabBarHeight: 56,
  /** Web で広げすぎないための最大幅 */
  maxContentWidth: 680,
  hairline: 1,
} as const;

function bezier(v: string): [number, number, number, number] {
  const m = v.match(/cubic-bezier\(([^)]+)\)/);
  const n = (m ? m[1] : '0,0,1,1').split(',').map((s) => Number.parseFloat(s));
  return [n[0], n[1], n[2], n[3]];
}

export const Motion = {
  duration: {
    instant: px(tokens.motion['duration-instant']),
    fast: px(tokens.motion['duration-fast']),
    base: px(tokens.motion['duration-base']),
    slow: px(tokens.motion['duration-slow']),
    slower: px(tokens.motion['duration-slower']),
  },
  /** Reanimated の Easing.bezier(...) に渡す。spring は完了・達成の瞬間だけ */
  easing: {
    standard: bezier(tokens.motion['ease-standard']),
    enter: bezier(tokens.motion['ease-enter']),
    exit: bezier(tokens.motion['ease-exit']),
    spring: bezier(tokens.motion['ease-spring']),
  },
} as const;

/** 押したときの不透明度 */
export const PressedOpacity = 0.6;

/** 押せない（無効・処理中）ときの不透明度（SPICA の .sp-button:disabled と同じ） */
export const DisabledOpacity = 0.45;
