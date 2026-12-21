import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { ListRow, ListSection } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { requestHomeScreenLoginCode, signOut, useSession } from '@/lib/auth';
import { confirmDestructive, showMessage } from '@/lib/dialog';
import { isIosBrowserTab } from '@/lib/pwa';
import { disablePush, enablePush, sendTestPush, usePushState, type PushState } from '@/lib/push';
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

const pushFooter: Record<PushState['kind'], string> = {
  unsupported: 'このブラウザでは通知を受け取れません。iPhone は Safari でホーム画面に追加して使ってください。',
  'needs-install':
    'iPhone では、Safari の共有ボタンから「ホーム画面に追加」をして、ホーム画面のアイコンから開くと通知をオンにできます。',
  denied: '通知が許可されていません。iPhone は設定アプリの「通知」で Stock Watcher を許可してください。',
  off: '押し目に到達・接近したときと急落したときに、引け後（日本株 17 時半ごろ、米国株 朝 7 時ごろ）に知らせます。',
  on: '押し目に到達・接近したときと急落したときに、引け後（日本株 17 時半ごろ、米国株 朝 7 時ごろ）に知らせます。',
};

/** 通知（Web 版だけ。ホーム画面に追加した iPhone の Web 版にも届く） */
function NotificationSection({ signedIn }: { signedIn: boolean }) {
  const [state, refresh] = usePushState();
  const [busy, setBusy] = useState(false);
  if (!state) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      showMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const footer = !signedIn && (state.kind === 'off' || state.kind === 'on') ? 'ログインすると通知をオンにできます。' : pushFooter[state.kind];
  return (
    <ListSection title="通知" footer={footer}>
      {state.kind === 'on' ? (
        <>
          <ListRow title="この端末の通知" detail="オン" />
          <ListRow
            title="テスト通知を送る"
            trailing={<Text variant="bodySm" color={busy ? 'fgMuted' : 'primary'}>{busy ? '送信中…' : '送る'}</Text>}
            onPress={
              busy
                ? undefined
                : () =>
                    run(async () => {
                      const sent = await sendTestPush();
                      if (sent === 0) throw new Error('通知を送れませんでした。いちど通知をオフにして、オンにし直してください。');
                    })
            }
          />
          <ListRow
            title="この端末の通知をオフにする"
            trailing={<Text variant="bodySm" color="danger">オフにする</Text>}
            onPress={busy ? undefined : () => run(disablePush)}
          />
        </>
      ) : state.kind === 'off' && signedIn ? (
        <ListRow
          title="通知をオンにする"
          trailing={<Text variant="bodySm" color={busy ? 'fgMuted' : 'primary'}>{busy ? '設定中…' : 'オンにする'}</Text>}
          onPress={busy ? undefined : () => run(enablePush)}
        />
      ) : (
        <ListRow
          title="この端末の通知"
          detail={
            state.kind === 'needs-install'
              ? 'ホーム画面に追加が必要'
              : state.kind === 'denied'
                ? '許可されていません'
                : state.kind === 'unsupported'
                  ? '使えません'
                  : 'ログインが必要'
          }
        />
      )}
    </ListSection>
  );
}

/**
 * iPhone の Safari でログインしているとき: ホーム画面のアプリに入れるログインコードを出す。
 * ホーム画面のアプリは Safari とログイン状態を共有しないため。
 */
function HomeScreenLoginSection() {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const show = async () => {
    setBusy(true);
    try {
      setCode((await requestHomeScreenLoginCode()).code);
    } catch (e) {
      showMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ListSection
      title="ホーム画面のアプリでログイン"
      footer={
        code
          ? 'ホーム画面のアプリのログイン画面で、メールアドレスとこのコードを入れてください。コードは 1 時間有効で、1 回だけ使えます。'
          : 'ホーム画面に追加したアプリは、Safari とは別にログインが必要です。コードを出して、アプリのログイン画面に入れてください。'
      }>
      {code ? (
        <ListRow title="ログインコード" trailing={<Text variant="title" tabular selectable>{code}</Text>} />
      ) : null}
      <ListRow
        title={code ? 'コードを出しなおす' : 'ログインコードを出す'}
        trailing={<Text variant="bodySm" color={busy ? 'fgMuted' : 'primary'}>{busy ? '発行中…' : '出す'}</Text>}
        onPress={busy ? undefined : show}
      />
    </ListSection>
  );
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
                if (await confirmDestructive('ログアウトしますか？', 'この端末からウォッチリストが消え、通知も止まります（Supabase には残ります）。', 'ログアウト')) {
                  await disablePush().catch(() => undefined);
                  await signOut();
                }
              }}
            />
          </>
        ) : (
          <ListRow title="ログイン" onPress={isSupabaseConfigured ? () => router.push('/sign-in') : undefined} detail={isSupabaseConfigured ? undefined : '設定なし'} />
        )}
      </ListSection>

      {session && isIosBrowserTab() ? <HomeScreenLoginSection /> : null}

      {Platform.OS === 'web' ? <NotificationSection signedIn={!!session} /> : null}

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
