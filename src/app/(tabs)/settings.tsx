import { StyleSheet, View } from 'react-native';

import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { confirmDestructive } from '@/lib/dialog';
import { isSupabaseConfigured } from '@/lib/supabase';
import { resetWatchState } from '@/lib/watch-store';
import { Radius, Spacing, TextStyles, useTheme, type ColorToken } from '@/theme';

const signalTokens: { token: ColorToken; label: string }[] = [
  { token: 'gain', label: '上昇' },
  { token: 'loss', label: '下落' },
  { token: 'dipReached', label: '押し目到達' },
  { token: 'dipNear', label: '押し目接近' },
  { token: 'dipLine', label: '押し目ライン' },
  { token: 'tint', label: '操作' },
];

export default function SettingsScreen() {
  const { colors, scheme } = useTheme();
  return (
    <Screen title="設定">
      <ListSection header="接続">
        <ListRow title="Supabase" detail={isSupabaseConfigured ? '接続設定あり' : '未設定'} />
        <ListRow title="外観" detail={scheme === 'dark' ? 'ダーク' : 'ライト'} />
      </ListSection>

      <ListSection header="データ" footer="ウォッチリストはこの端末に保存しています（ログインと同期は今後対応）。">
        <ListRow
          title="お試しデータに戻す"
          trailing={<Text variant="body" color="tint">実行</Text>}
          onPress={async () => {
            if (await confirmDestructive('お試しデータに戻しますか？', 'いまのリストと押し目の設定は消えます。', '戻す')) resetWatchState('demo');
          }}
        />
        <ListRow
          title="すべて消す"
          trailing={<Text variant="body" color="loss">削除</Text>}
          onPress={async () => {
            if (await confirmDestructive('すべて消しますか？', 'リストと押し目の設定がすべて消えます。')) resetWatchState('empty');
          }}
        />
      </ListSection>

      <ListSection header="デザイントークン・カラー" footer="色は意味にだけ使います。それ以外はグレースケールです。">
        {signalTokens.map(({ token, label }) => (
          <ListRow
            key={token}
            title={label}
            trailing={
              <View style={styles.swatchRow}>
                <Text variant="footnote" color="labelSecondary">
                  {token}
                </Text>
                <View style={[styles.swatch, { backgroundColor: colors[token] }]} />
              </View>
            }
          />
        ))}
      </ListSection>

      <ListSection header="デザイントークン・文字">
        {(Object.keys(TextStyles) as (keyof typeof TextStyles)[]).map((variant) => (
          <ListRow
            key={variant}
            title={variant}
            trailing={<Text variant={variant}>あAa123</Text>}
          />
        ))}
      </ListSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  swatch: { width: 28, height: 28, borderRadius: Radius.sm },
});
