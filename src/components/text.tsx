import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import {
  NumericStyles,
  TabularNums,
  TextStyles,
  fontFamilyFor,
  useTheme,
  type ColorToken,
  type FontRole,
  type TextVariant,
} from '@/theme';

export type TextProps = RNTextProps & {
  /** HIG のテキストスタイル、または数字用スタイル */
  variant?: TextVariant;
  /** カラートークン名（既定: fg） */
  color?: ColorToken;
  /** 等幅数字にする（数字用スタイルでは常に有効） */
  tabular?: boolean;
  /** 書体の役割（既定: 数字用スタイルなら numeric = Inter、それ以外は sans = LINE Seed JP） */
  font?: FontRole;
};

export function Text({ variant = 'body', color = 'fg', tabular, font, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const isNumeric = variant in NumericStyles;
  const typeStyle = isNumeric
    ? NumericStyles[variant as keyof typeof NumericStyles]
    : TextStyles[variant as keyof typeof TextStyles];

  // 太さは fontWeight ではなくファミリー名で切り替える（カスタムフォントのため）
  const merged: TextStyle =
    (StyleSheet.flatten([
      { color: colors[color] },
      typeStyle,
      isNumeric || tabular ? TabularNums : null,
      style,
    ]) as TextStyle | undefined) ?? {};
  const { fontWeight, ...rest2 } = merged;
  const fontFamily = merged.fontFamily ?? fontFamilyFor(font ?? (isNumeric ? 'numeric' : 'sans'), fontWeight);

  return <RNText style={{ ...rest2, fontFamily }} {...rest} />;
}
