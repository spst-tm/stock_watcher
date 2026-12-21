/**
 * 入力まわりの部品（テキスト入力・セグメント・ボタン）。見た目は SPICA のトークンだけで決める。
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/components/text';
import { fontFor, Layout, PressedOpacity, Radius, Space, TextStyles, useTheme, type ColorToken } from '@/theme';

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
        placeholderTextColor={colors.fgMuted}
        style={[styles.input, TextStyles.body, { color: colors.fg, ...fontFor('sans', '400'), fontVariant: ['tabular-nums'] }]}
        accessibilityLabel={label}
        {...input}
      />
      {unit ? (
        <Text variant="body" color="fgMuted">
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
      placeholderTextColor={colors.fgMuted}
      style={[styles.textArea, TextStyles.body, { color: colors.fg, ...fontFor('sans', '400') }]}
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
      style={[styles.segmented, { backgroundColor: colors.fillSubtle }]}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, selected && { backgroundColor: colors.fillStrong }]}>
            <Text variant="caption" style={{ fontWeight: selected ? '600' : '400' }} numberOfLines={1}>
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
  /** 既定は primary（操作色）。削除は loss */
  color?: ColorToken;
  disabled?: boolean;
  align?: 'left' | 'center';
};

/** リスト内のボタン行（「押し目を追加」「削除」など） */
export function ActionRow({ title, onPress, color = 'primary', disabled, align = 'left' }: ActionRowProps) {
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

/** ナビゲーションバーのテキストボタン（保存・完了など） */
export function HeaderTextButton({ title, onPress, bold, disabled }: { title: string; onPress: () => void; bold?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [styles.headerButton, (pressed || disabled) && { opacity: PressedOpacity }]}>
      <Text variant="body" color="primary" style={{ fontWeight: bold ? '700' : '400' }}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: Layout.rowMinHeight,
    paddingHorizontal: Space.s4,
    paddingVertical: Space.s3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  label: { flexShrink: 0 },
  input: { flex: 1, minWidth: 0, textAlign: 'right', padding: 0, minHeight: 22 },
  textArea: { minHeight: 96, paddingVertical: Space.s3, paddingHorizontal: Space.s4, textAlignVertical: 'top' },
  segmented: { flexDirection: 'row', borderRadius: Radius.md, padding: 2, gap: 2 },
  segment: {
    flex: 1,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    paddingHorizontal: Space.s2,
  },
  segmentedRow: { paddingHorizontal: Space.s4, paddingVertical: Space.s3 },
  headerButton: { paddingHorizontal: Space.s1, minHeight: Layout.minTouchTarget, justifyContent: 'center' },
});
