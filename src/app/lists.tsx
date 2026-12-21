import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ActionRow, HeaderTextButton } from '@/components/form';
import { ListSection } from '@/components/list';
import { confirmDestructive, runOrShowError } from '@/lib/dialog';
import type { Watchlist } from '@/lib/types';
import {
  createList,
  deleteList,
  MaxListNameLength,
  moveList,
  renameList,
  sortedLists,
  updateWatchState,
  updateWatchStateWith,
  useWatchState,
  watchesInList,
} from '@/lib/watch-store';
import { FontFamily, Layout, PressedOpacity, Spacing, TextStyles, useTheme } from '@/theme';

/** リスト（カテゴリ）の作成・名前変更・並べ替え・削除 */
export default function ListsScreen() {
  const { colors } = useTheme();
  const state = useWatchState();
  const lists = sortedLists(state);
  const [newName, setNewName] = useState('');

  const add = () => {
    if (!newName.trim()) return;
    if (runOrShowError(() => updateWatchStateWith((s) => createList(s, newName)))) setNewName('');
  };

  return (
    <ScrollView style={{ backgroundColor: colors.backgroundGrouped }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerRight: () => <HeaderTextButton title="完了" bold onPress={() => router.back()} /> }} />
      <View style={styles.inner}>
        <ListSection header="リスト" footer="名前をタップして変更できます。リストを消しても、銘柄の押し目設定は残ります。">
          {lists.map((list, i) => (
            <ListEditRow
              key={list.id}
              list={list}
              count={watchesInList(state, list.id).length}
              isFirst={i === 0}
              isLast={i === lists.length - 1}
            />
          ))}
        </ListSection>

        <ListSection header="新しいリスト">
          <View style={styles.row}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={add}
              maxLength={MaxListNameLength}
              placeholder="例: 高配当、米国テック"
              placeholderTextColor={colors.labelTertiary}
              returnKeyType="done"
              accessibilityLabel="新しいリストの名前"
              style={[styles.input, TextStyles.body, { color: colors.label, fontFamily: FontFamily.sans }]}
            />
          </View>
          <ActionRow title="＋ リストを作成" onPress={add} disabled={!newName.trim()} />
        </ListSection>
      </View>
    </ScrollView>
  );
}

function ListEditRow({ list, count, isFirst, isLast }: { list: Watchlist; count: number; isFirst: boolean; isLast: boolean }) {
  const { colors } = useTheme();
  const [name, setName] = useState(list.name);

  const commit = () => {
    if (name.trim() === list.name) return;
    if (!runOrShowError(() => updateWatchState((s) => renameList(s, list.id, name)))) setName(list.name);
  };

  const remove = async () => {
    const ok = await confirmDestructive(
      `「${list.name}」を削除しますか？`,
      count > 0 ? `${count}銘柄はリストから外れますが、押し目の設定は残ります。` : 'このリストは空です。',
    );
    if (ok) updateWatchState((s) => deleteList(s, list.id));
  };

  const iconButton = (label: string, symbol: { ios: string; web: string }, onPress: () => void, disabled = false, tint = colors.tint) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && { opacity: disabled ? 0.25 : PressedOpacity }]}>
      <SymbolView
        name={{ ios: symbol.ios as never, android: symbol.web as never, web: symbol.web as never }}
        size={20}
        tintColor={tint}
      />
    </Pressable>
  );

  return (
    <View style={styles.row}>
      <TextInput
        value={name}
        onChangeText={setName}
        onBlur={commit}
        onSubmitEditing={commit}
        maxLength={MaxListNameLength}
        accessibilityLabel={`${list.name}の名前`}
        style={[styles.input, TextStyles.body, { color: colors.label, fontFamily: FontFamily.sans }]}
      />
      {iconButton('上へ', { ios: 'chevron.up', web: 'keyboard_arrow_up' }, () => updateWatchState((s) => moveList(s, list.id, -1)), isFirst)}
      {iconButton('下へ', { ios: 'chevron.down', web: 'keyboard_arrow_down' }, () => updateWatchState((s) => moveList(s, list.id, 1)), isLast)}
      {iconButton('削除', { ios: 'trash', web: 'delete' }, remove, false, colors.loss)}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingVertical: Spacing.lg, paddingBottom: Spacing.huge * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Spacing.xxl,
  },
  row: {
    minHeight: Layout.rowMinHeight,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  input: { flex: 1, minWidth: 0, padding: 0, minHeight: 36 },
  iconButton: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
