import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import {
  NumericStyles,
  TabularNums,
  TextStyles,
  fontFor,
  useTheme,
  type ColorToken,
  type FontRole,
  type TextVariant,
  type TypeStyle,
} from '@/theme';

export type TextProps = RNTextProps & {
  /** SPICA の文字スタイル（display / headline / title / heading / body / bodySm / label / caption / code / meta）か数字用スタイル */
  variant?: TextVariant;
  /** カラートークン名（既定: fg） */
  color?: ColorToken;
  /** 等幅数字にする（数字用スタイルでは常に有効） */
  tabular?: boolean;
  /** 書体の役割を上書きする（通常はスタイルが決める） */
  font?: FontRole;
};

/** アプリの文字はすべてこれを通す（書体・太さ・色をトークンから決める） */
export function Text({ variant = 'body', color = 'fg', tabular, font, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const isNumeric = variant in NumericStyles;
  const type: TypeStyle = isNumeric
    ? NumericStyles[variant as keyof typeof NumericStyles]
    : TextStyles[variant as keyof typeof TextStyles];
  const { role, uppercase, ...typeStyle } = type;

  const merged: TextStyle =
    (StyleSheet.flatten([
      { color: colors[color] },
      typeStyle,
      uppercase ? { textTransform: 'uppercase' } : null,
      isNumeric || tabular ? TabularNums : null,
      style,
    ]) as TextStyle | undefined) ?? {};

  // カスタムフォントは太さをファミリー名で切り替える（iOS）。Web は CSS の font-weight
  const { fontWeight, ...withoutWeight } = merged;
  const resolvedRole: FontRole = font ?? (role === 'numeric' ? 'sans' : role);
  const fontStyle = merged.fontFamily ? { fontFamily: merged.fontFamily, fontWeight } : fontFor(resolvedRole, fontWeight);

  return <RNText style={{ ...withoutWeight, ...fontStyle }} {...rest} />;
}
