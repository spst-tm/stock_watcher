import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import {
  FontFamily,
  NumericStyles,
  TabularNums,
  TextStyles,
  useTheme,
  type ColorToken,
  type TextVariant,
} from '@/theme';

export type TextProps = RNTextProps & {
  /** HIG のテキストスタイル、または数字用スタイル */
  variant?: TextVariant;
  /** カラートークン名（既定: label） */
  color?: ColorToken;
  /** 等幅数字にする（数字用スタイルでは常に有効） */
  tabular?: boolean;
};

export function Text({ variant = 'body', color = 'label', tabular, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  const isNumeric = variant in NumericStyles;
  const typeStyle = isNumeric
    ? NumericStyles[variant as keyof typeof NumericStyles]
    : TextStyles[variant as keyof typeof TextStyles];

  return (
    <RNText
      style={[
        { fontFamily: FontFamily.sans, color: colors[color] },
        typeStyle,
        (isNumeric || tabular) && TabularNums,
        style,
      ]}
      {...rest}
    />
  );
}
