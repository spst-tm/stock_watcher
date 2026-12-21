import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, Trash2, type LucideIcon } from 'lucide-react-native';

import { Chips } from '@/components/chips';
import { ActionRow, HeaderTextButton } from '@/components/form';
import { ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { CategoryLabel, categoryOf, ListCategories } from '@/lib/categories';
import { confirmDestructive, runOrShowError, showMessage } from '@/lib/dialog';
import type { ListCategory, ListColor, Watchlist } from '@/lib/types';
import {
  addPresetList,
  createList,
  ListPresets,
  deleteList,
  MaxListNameLength,
  moveList,
  renameList,
  setListCategory,
  setListColor,
  sortedLists,
  updateWatchState,
  updateWatchStateWith,
  useWatchState,
  watchesInList,
  type ListPreset,
} from '@/lib/watch-store';
import {
  fontFor,
  Layout,
  ListColorLabel,
  ListColorNames,
  ListColors,
  PressedOpacity,
  Radius,
  Size,
  Space,
  TextStyles,
  useTheme,
} from '@/theme';

/** リスト（カテゴリ）の作成・名前変更・並べ替え・削除 */
export default function ListsScreen() {
  const { colors } = useTheme();
  const state = useWatchState();
  const lists = sortedLists(state);
  const [newName, setNewName] = useState('');
  const [addingPreset, setAddingPreset] = useState<string | null>(null);

  const add = () => {
    if (!newName.trim()) return;
    if (runOrShowError(() => updateWatchStateWith((s) => createList(s, newName)))) setNewName('');
  };

  const addPreset = async (preset: ListPreset) => {
    setAddingPreset(preset.id);
    try {
      const { missing } = await addPresetList(preset);
      if (missing.length) {
        showMessage(`「${preset.name}」を追加しました`, `銘柄マスタに見つからなかったため、${missing.map((m) => m.name).join('・')}は入れていません。`);
      }
    } catch (e) {
      showMessage('リストを追加できませんでした', e instanceof Error ? e.message : String(e));
    } finally {
      setAddingPreset(null);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg100 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerRight: () => <HeaderTextButton title="完了" bold onPress={() => router.back()} /> }} />
      <View style={styles.inner}>
        <ListSection title="リスト" footer="名前をタップして変更できます。色はウォッチの一覧でリストを見分ける目印になります。カテゴリで一覧に出す指標が変わります（配当＝利回り、優待＝内容と必要株数、ハイグロース＝売上成長・ROE、安定＝自己資本比率・値動き）。リストを消しても、銘柄の押し目設定は残ります。">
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

        <ListSection title="テンプレートから追加" footer="銘柄が入ったリストを作ります。銘柄はあとから入れ替えられます。">
          {ListPresets.map((preset) => {
            const exists = lists.some((l) => l.name === preset.name);
            const title = addingPreset === preset.id
              ? `${preset.name}を追加中…`
              : exists
                ? `${preset.name}（追加済み）`
                : `＋ ${preset.name}（${preset.items.length}銘柄）`;
            return <ActionRow key={preset.id} title={title} onPress={() => addPreset(preset)} disabled={exists || addingPreset != null} />;
          })}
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

  const setColor = (color: ListColor | null) => updateWatchState((s) => setListColor(s, list.id, color));

  return (
    <View>
      <View style={styles.row}>
        {list.color ? <View style={[styles.nameDot, { backgroundColor: ListColors[list.color] }]} /> : null}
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
      <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel={`${list.name}の色`}>
        <Pressable
          onPress={() => setColor(null)}
          accessibilityRole="radio"
          accessibilityLabel="色なし"
          accessibilityState={{ checked: !list.color }}
          hitSlop={4}
          style={[styles.swatch, { borderColor: !list.color ? colors.fg : colors.lineStrong, borderWidth: !list.color ? 2 : 1 }]}
        />
        {ListColorNames.map((c) => {
          const selected = list.color === c;
          return (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              accessibilityRole="radio"
              accessibilityLabel={ListColorLabel[c]}
              accessibilityState={{ checked: selected }}
              hitSlop={4}
              style={({ pressed }) => [styles.swatch, { backgroundColor: ListColors[c] }, pressed && { opacity: PressedOpacity }]}>
              {selected ? <Check size={Size.iconSm} color={colors.bg100} strokeWidth={2} /> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.category}>
        <Text variant="caption" color="fgMuted">
          カテゴリ
        </Text>
        <View style={styles.categoryChips}>
          <Chips
            items={[...ListCategories.map((c) => ({ id: c, label: CategoryLabel[c] })), { id: 'none', label: 'なし' }]}
            selectedId={categoryOf(list) ?? 'none'}
            onSelect={(id) =>
              updateWatchState((s) => setListCategory(s, list.id, id === 'none' ? null : (id as ListCategory)))
            }
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  category: { flexDirection: 'row', alignItems: 'center', gap: Space.s3, paddingHorizontal: Space.s4, paddingBottom: Space.s3 },
  categoryChips: { flex: 1, minWidth: 0 },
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
  nameDot: { width: 10, height: 10, borderRadius: Radius.full, marginRight: Space.s1 },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s3,
    paddingLeft: Space.s4,
    paddingRight: Space.s4,
    paddingBottom: Space.s3,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
});
