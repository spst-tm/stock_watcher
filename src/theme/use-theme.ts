import { Colors, DefaultAppearance, type ColorScheme, type Palette } from './colors';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type Theme = {
  scheme: ColorScheme;
  colors: Palette;
};

/** 現在の外観（ライト / ダーク）に合わせたパレットを返す */
export function useTheme(): Theme {
  const system = useColorScheme();
  const scheme: ColorScheme =
    DefaultAppearance === 'system' ? (system === 'dark' ? 'dark' : 'light') : DefaultAppearance;
  return { scheme, colors: Colors[scheme] };
}
