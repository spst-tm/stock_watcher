import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { signOut, useSession } from '@/lib/auth';
import { confirmDestructive, showMessage } from '@/lib/dialog';
import { isSupabaseConfigured } from '@/lib/supabase';
import { resetWatchState, takeSyncNotice, useSyncStatus, type SyncStatus } from '@/lib/watch-store';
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

function syncLabel(status: SyncStatus): string {
  switch (status.kind) {
    case 'local':
      return 'この端末だけ';
    case 'syncing':
      return '同期中…';
    case 'synced':
      return '同期ずみ';
    case 'error':
      return '同期できませんでした';
  }
}

export default function SettingsScreen() {
  const session = useSession();
  const status = useSyncStatus();

  useEffect(() => {
    if (status.kind !== 'synced') return;
    const notice = takeSyncNotice();
    if (notice) showMessage('ウォッチリストを引き継ぎました', notice);
  }, [status]);

  return (
    <Screen title="設定">
      <ListSection
        title="アカウント"
        footer={
          !isSupabaseConfigured
            ? 'Supabase の接続設定がないため、ウォッチリストはこの端末だけに保存されます。'
            : session
              ? status.kind === 'error'
                ? status.message
                : 'iPhone と Web で同じウォッチリストを使えます。'
              : 'ログインすると、iPhone と Web で同じウォッチリストを使えます。'
        }>
        {session ? (
          <>
            <ListRow title="ログイン中" detail={session.user.email ?? ''} />
            <ListRow title="ウォッチリスト" detail={syncLabel(status)} />
            <ListRow
              title="ログアウト"
              trailing={<Text variant="bodySm" color="danger">ログアウト</Text>}
              onPress={async () => {
                if (await confirmDestructive('ログアウトしますか？', 'この端末からウォッチリストが消えます（Supabase には残ります）。', 'ログアウト')) {
                  await signOut();
                }
              }}
            />
          </>
        ) : (
          <ListRow title="ログイン" onPress={isSupabaseConfigured ? () => router.push('/sign-in') : undefined} detail={isSupabaseConfigured ? undefined : '設定なし'} />
        )}
      </ListSection>

      <ListSection title="接続">
        <ListRow title="Supabase" detail={isSupabaseConfigured ? '設定ずみ' : 'まだ'} />
        <ListRow title="デザインシステム" detail="SPICA" />
      </ListSection>

      <ListSection title="データ">
        {session ? null : (
          <ListRow
            title="お試しデータに戻す"
            trailing={<Text variant="bodySm" color="primary">戻す</Text>}
            onPress={async () => {
              if (await confirmDestructive('お試しデータに戻しますか？', 'いまのリストと押し目の設定は消えます。', '戻す')) resetWatchState('demo');
            }}
          />
        )}
        <ListRow
          title="すべて消す"
          trailing={<Text variant="bodySm" color="danger">消す</Text>}
          onPress={async () => {
            if (await confirmDestructive('すべて消しますか？', session ? 'リストと押し目の設定が、ほかの端末からも消えます。' : 'リストと押し目の設定がすべて消えます。', '消す')) resetWatchState('empty');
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
