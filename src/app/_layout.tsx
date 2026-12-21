import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme as NavigationTheme } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { initAuth } from '@/lib/auth';
import { registerServiceWorker } from '@/lib/push';
import { FontAssets, useTheme } from '@/theme';

// フォントを読み込むまでスプラッシュを出しておく
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const [fontsLoaded, fontError] = useFonts(FontAssets);

  // ログイン状態を読み、ログイン中ならウォッチリストの同期を始める
  useEffect(() => initAuth(), []);
  // Web 版: 通知を受け取り、押したら画面を開く Service Worker
  useEffect(() => void registerServiceWorker(), []);

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme: NavigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.bg100,
      card: colors.surface,
      text: colors.fg,
      border: colors.line,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* タブの上に、銘柄詳細（プッシュ）と検索・編集（モーダル）を重ねる */}
      <Stack
        screenOptions={{
          headerTintColor: colors.primary,
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg100 },
          contentStyle: { backgroundColor: colors.bg100 },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'ウォッチ' }} />
        <Stack.Screen name="watch/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="watch/[id]/dip" options={{ presentation: 'modal', title: '押し目' }} />
        <Stack.Screen name="search" options={{ presentation: 'modal', title: '銘柄を追加' }} />
        <Stack.Screen name="lists" options={{ presentation: 'modal', title: 'リストを編集' }} />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'ログイン' }} />
        <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
