import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ActionRow, FieldRow } from '@/components/form';
import { ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { sendSignInCode, useSession, verifySignInCode } from '@/lib/auth';
import { showMessage } from '@/lib/dialog';
import { isStandaloneApp } from '@/lib/pwa';
import { Layout, Space, useTheme } from '@/theme';

/** ログイン: メールアドレス → メールに届いたコード */
export default function SignInScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const session = useSession();
  // ホーム画面に追加したアプリ（iPhone）: メールのリンクは Safari で開くので、Safari で出したコードを入れてもらう
  const [standalone] = useState(isStandaloneApp);

  // メールのリンクでログインできたら閉じる
  useEffect(() => {
    if (session && router.canGoBack()) router.back();
  }, [session]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      showMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      await sendSignInCode(email);
      setSent(true);
    });

  const verify = () =>
    run(async () => {
      await verifySignInCode(email, code);
      router.back();
    });

  return (
    <ScrollView style={{ backgroundColor: colors.bg100 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'ログイン' }} />
      <View style={styles.inner}>
        <Text variant="bodySm" color="fgMuted">
          {standalone
            ? 'ホーム画面のアプリでは、メールのリンクが Safari で開きます。次の順でログインしてください。\n1. メールを送り、届いたリンクを開く（Safari でログインします）\n2. Safari の設定画面で「ログインコードを出す」を押す\n3. このアプリに戻り、コードを入れる'
            : `ログインすると、iPhone と Web で同じウォッチリストを見たり編集したりできます。パスワードは要りません。メールに届くリンクを、この${Platform.OS === 'web' ? 'ブラウザ' : 'iPhone'}で開くとログインします。`}
        </Text>

        <ListSection title="メールアドレス" footer={sent ? `${email.trim()} にログイン用のメールを送りました。メールの「Sign in」を開いてください。届かないときは迷惑メールも見てください。` : undefined}>
          <FieldRow
            label="メール"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setSent(false);
            }}
            onSubmitEditing={send}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            placeholder="you@example.com"
            autoFocus
          />
          <ActionRow title={sent ? 'メールを送りなおす' : 'ログイン用のメールを送る'} onPress={send} disabled={busy || !email.trim()} />
        </ListSection>

        {sent || standalone ? (
          <ListSection
            title="コードでログイン"
            footer={
              standalone
                ? 'Safari でログインしたあと、設定画面の「ログインコードを出す」で出た数字を入れてください。'
                : 'メールに数字のコードが書かれている場合は、ここに入れてもログインできます。'
            }>
            <FieldRow
              label="コード"
              value={code}
              onChangeText={setCode}
              onSubmitEditing={verify}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              placeholder="123456"
              autoFocus={!standalone}
            />
            <ActionRow title="ログイン" onPress={verify} disabled={busy || !code.trim() || !email.trim()} />
          </ListSection>
        ) : null}
      </View>
    </ScrollView>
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
});
