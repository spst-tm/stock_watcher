import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp, Trash2, type LucideIcon } from 'lucide-react-native';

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
import { fontFor, Layout, PressedOpacity, Size, Space, TextStyles, useTheme } from '@/theme';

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
    <ScrollView style={{ backgroundColor: colors.bg100 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerRight: () => <HeaderTextButton title="完了" bold onPress={() => router.back()} /> }} />
      <View style={styles.inner}>
        <ListSection title="リスト" footer="名前をタップして変更できます。リストを消しても、銘柄の押し目設定は残ります。">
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

        <ListSection title="新しいリスト">
          <View style={styles.row}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={add}
              maxLength={MaxListNameLength}
              placeholder="例: 高配当、米国テック"
              placeholderTextColor={colors.fgMuted}
              returnKeyType="done"
              accessibilityLabel="新しいリストの名前"
              style={[styles.input, TextStyles.body, { color: colors.fg, ...fontFor('sans', '400') }]}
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

  const iconButton = (label: string, Icon: LucideIcon, onPress: () => void, disabled = false, tint = colors.fg) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && { opacity: disabled ? 0.25 : PressedOpacity }]}>
      <Icon size={Size.iconMd} color={tint} strokeWidth={1.5} />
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
        style={[styles.input, TextStyles.body, { color: colors.fg, ...fontFor('sans', '400') }]}
      />
      {iconButton('上へ', ChevronUp, () => updateWatchState((s) => moveList(s, list.id, -1)), isFirst)}
      {iconButton('下へ', ChevronDown, () => updateWatchState((s) => moveList(s, list.id, 1)), isLast)}
      {iconButton('削除', Trash2, remove, false, colors.loss)}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingVertical: Space.s4, paddingBottom: Space.s12 * 2 },
  inner: {
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Layout.screenMargin,
    gap: Space.s6,
  },
  row: {
    minHeight: Layout.rowMinHeight,
    paddingLeft: Space.s4,
    paddingRight: Space.s2,
    paddingVertical: Space.s1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s1,
  },
  input: { flex: 1, minWidth: 0, padding: 0, minHeight: 36 },
  iconButton: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
