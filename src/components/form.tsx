/**
 * 入力まわりの部品（テキスト入力・セグメント・ボタン）。見た目はデザイントークンだけで決める。
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/components/text';
import { FontFamily, Layout, PressedOpacity, Radius, Spacing, TextStyles, useTheme, type ColorToken } from '@/theme';

type FieldRowProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** 入力欄の右に添える単位（%・株 など） */
  unit?: string;
};

/** リスト行の中のテキスト入力（左にラベル、右に入力） */
export function FieldRow({ label, unit, ...input }: FieldRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.labelTertiary}
        style={[styles.input, TextStyles.body, { color: colors.label, fontFamily: FontFamily.sans, fontVariant: ['tabular-nums'] }]}
        accessibilityLabel={label}
        {...input}
      />
      {unit ? (
        <Text variant="body" color="labelSecondary">
          {unit}
        </Text>
      ) : null}
    </View>
  );
}

/** 複数行のメモ入力 */
export function TextArea(props: Omit<TextInputProps, 'style' | 'multiline'>) {
  const { colors } = useTheme();
  return (
    <TextInput
      multiline
      placeholderTextColor={colors.labelTertiary}
      style={[styles.textArea, TextStyles.body, { color: colors.label, fontFamily: FontFamily.sans }]}
      {...props}
    />
  );
}

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
};

/** iOS の UISegmentedControl 風 */
export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.segmented, { backgroundColor: colors.fillTertiary }]}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, selected && { backgroundColor: colors.backgroundTertiary }]}>
            <Text variant="footnote" style={{ fontWeight: selected ? '600' : '400' }} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** セグメントをリスト行に置くときの余白 */
export function SegmentedRow({ children }: { children: ReactNode }) {
  return <View style={styles.segmentedRow}>{children}</View>;
}

type ActionRowProps = {
  title: string;
  onPress: () => void;
  /** 既定は tint（操作色）。削除は loss */
  color?: ColorToken;
  disabled?: boolean;
  align?: 'left' | 'center';
};

/** リスト内のボタン行（「押し目を追加」「削除」など） */
export function ActionRow({ title, onPress, color = 'tint', disabled, align = 'left' }: ActionRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.row, pressed && { opacity: PressedOpacity }, disabled && { opacity: 0.4 }]}>
      <Text variant="body" color={color} style={{ flex: 1, textAlign: align }}>
        {title}
      </Text>
    </Pressable>
  );
}

type PillButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'tinted';
  disabled?: boolean;
};

/** 角丸のボタン（画面上部の「銘柄を追加」など） */
export function PillButton({ title, onPress, variant = 'tinted', disabled }: PillButtonProps) {
  const { colors } = useTheme();
  const filled = variant === 'filled';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: filled ? colors.tint : colors.fillTertiary },
        pressed && { opacity: PressedOpacity },
        disabled && { opacity: 0.4 },
      ]}>
      <Text variant="subheadline" style={{ color: filled ? '#FFFFFF' : colors.tint, fontWeight: '600' }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** ナビゲーションバーのテキストボタン（保存・完了など） */
export function HeaderTextButton({ title, onPress, bold, disabled }: { title: string; onPress: () => void; bold?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [styles.headerButton, (pressed || disabled) && { opacity: PressedOpacity }]}>
      <Text variant="body" color="tint" style={{ fontWeight: bold ? '600' : '400' }}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Layout.rowMinHeight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  label: { flexShrink: 0 },
  input: { flex: 1, minWidth: 0, textAlign: 'right', padding: 0, minHeight: 22 },
  textArea: { minHeight: 88, padding: Spacing.lg, textAlignVertical: 'top' },
  segmented: { flexDirection: 'row', borderRadius: Radius.md, padding: 2, gap: 2 },
  segment: {
    flex: 1,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md - 2,
    paddingHorizontal: Spacing.sm,
  },
  segmentedRow: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  pill: {
    minHeight: 34,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButton: { paddingHorizontal: Spacing.xs, minHeight: Layout.minTouchTarget, justifyContent: 'center' },
});
