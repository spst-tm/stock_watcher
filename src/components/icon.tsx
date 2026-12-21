import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { LucideIcon } from 'lucide-react-native';

import { Size } from '@/theme';

export type { LucideIcon };

export type IconSource =
  | { icon: LucideIcon; symbol?: never }
  /** @deprecated SPICA のアイコンは Lucide。`icon` を使う */
  | { icon?: never; symbol: SymbolViewProps['name'] };

type IconProps = IconSource & { size?: number; color: string };

/** SPICA のアイコン: Lucide、線 1.5px、色は currentColor 相当（color で渡す） */
export function Icon({ icon: LIcon, symbol, size = Size.iconLg, color }: IconProps) {
  if (LIcon) return <LIcon size={size} color={color} strokeWidth={1.5} />;
  return <SymbolView name={symbol!} size={size} tintColor={color} />;
}
