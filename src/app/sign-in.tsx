import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ActionRow, FieldRow } from '@/components/form';
import { ListSection } from '@/components/list';
import { Text } from '@/components/text';
import { sendSignInCode, useSession, verifySignInCode } from '@/lib/auth';
import { showMessage } from '@/lib/dialog';
import { Layout, Space, useTheme } from '@/theme';

/** ログイン: メールアドレス → メールに届いたコード */
export default function SignInScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const session = useSession();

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
          ログインすると、iPhone と Web で同じウォッチリストを見たり編集したりできます。パスワードは要りません。メールに届くリンクを、この{Platform.OS === 'web' ? 'ブラウザ' : 'iPhone'}で開くとログインします。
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

        {sent ? (
          <ListSection title="コードでログイン" footer="メールに数字のコードが書かれている場合は、ここに入れてもログインできます。">
            <FieldRow
              label="コード"
              value={code}
              onChangeText={setCode}
              onSubmitEditing={verify}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              placeholder="123456"
              autoFocus
            />
            <ActionRow title="ログイン" onPress={verify} disabled={busy || !code.trim()} />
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
