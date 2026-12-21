import { Colors, type ColorScheme, type Palette } from './colors';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type Theme = {
  scheme: ColorScheme;
  colors: Palette;
};

/** 現在のカラースキーム（ライト / ダーク）に合わせたパレットを返す */
export function useTheme(): Theme {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: Colors[scheme] };
}
