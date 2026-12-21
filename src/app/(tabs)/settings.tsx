import { StyleSheet, View } from 'react-native';

import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { confirmDestructive } from '@/lib/dialog';
import { isSupabaseConfigured } from '@/lib/supabase';
import { resetWatchState } from '@/lib/watch-store';
import { Radius, SpicaTextStyles, Space, useTheme, type ColorToken } from '@/theme';

const signalTokens: { token: ColorToken; label: string }[] = [
  { token: 'primary', label: '主役・押し目到達' },
  { token: 'success', label: '上昇' },
  { token: 'danger', label: '下落' },
  { token: 'warning', label: '押し目接近' },
];

const surfaceTokens: { token: ColorToken; label: string }[] = [
  { token: 'bg100', label: '地' },
  { token: 'surface', label: '面' },
  { token: 'fillSubtle', label: '面（半透明・弱）' },
  { token: 'fillStrong', label: '面（半透明・強）' },
];

function Swatch({ token }: { token: ColorToken }) {
  const { colors } = useTheme();
  return (
    <View style={styles.swatchRow}>
      <Text variant="code" color="fgMuted">
        {token}
      </Text>
      <View style={[styles.swatch, { backgroundColor: colors[token], borderColor: colors.line }]} />
    </View>
  );
}

export default function SettingsScreen() {
  return (
    <Screen title="設定">
      <ListSection title="接続">
        <ListRow title="Supabase" detail={isSupabaseConfigured ? '設定ずみ' : 'まだ'} />
        <ListRow title="デザインシステム" detail="SPICA" />
      </ListSection>

      <ListSection title="データ" footer="ウォッチリストはこの端末に保存しています。ログインと同期はこれから。">
        <ListRow
          title="お試しデータに戻す"
          trailing={<Text variant="bodySm" color="primary">戻す</Text>}
          onPress={async () => {
            if (await confirmDestructive('お試しデータに戻しますか？', 'いまのリストと押し目の設定は消えます。', '戻す')) resetWatchState('demo');
          }}
        />
        <ListRow
          title="すべて消す"
          trailing={<Text variant="bodySm" color="danger">消す</Text>}
          onPress={async () => {
            if (await confirmDestructive('すべて消しますか？', 'リストと押し目の設定がすべて消えます。', '消す')) resetWatchState('empty');
          }}
        />
      </ListSection>

      <ListSection title="色" footer="色は意味のある所にだけ。primary の塗りは 1 画面に 1 つ。">
        {signalTokens.map(({ token, label }) => (
          <ListRow key={token} title={label} trailing={<Swatch token={token} />} />
        ))}
      </ListSection>

      <ListSection title="面">
        {surfaceTokens.map(({ token, label }) => (
          <ListRow key={token} title={label} trailing={<Swatch token={token} />} />
        ))}
      </ListSection>

      <ListSection title="文字">
        {(Object.keys(SpicaTextStyles) as (keyof typeof SpicaTextStyles)[]).map((variant) => (
          <ListRow key={variant} title={variant} trailing={<Text variant={variant} numberOfLines={1}>あAa12</Text>} />
        ))}
      </ListSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  swatch: { width: 28, height: 28, borderRadius: Radius.sm, borderWidth: 1 },
});
