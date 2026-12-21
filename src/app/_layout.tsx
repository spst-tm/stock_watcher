import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme as NavigationTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useTheme } from '@/theme';

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme: NavigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.tint,
      background: colors.backgroundGrouped,
      card: colors.backgroundSecondary,
      text: colors.label,
      border: colors.separator,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="auto" />
      {/* タブの上に、銘柄詳細（プッシュ）と検索・編集（シート）を重ねる */}
      <Stack screenOptions={{ headerTintColor: colors.tint, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'ウォッチ' }} />
        <Stack.Screen name="watch/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="watch/[id]/dip" options={{ presentation: 'modal', title: '押し目' }} />
        <Stack.Screen name="search" options={{ presentation: 'modal', title: '銘柄を追加' }} />
        <Stack.Screen name="lists" options={{ presentation: 'modal', title: 'リストを編集' }} />
      </Stack>
    </ThemeProvider>
  );
}
