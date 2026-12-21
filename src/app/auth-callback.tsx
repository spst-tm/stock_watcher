import { Redirect } from 'expo-router';

/**
 * iPhone でメールのリンクを開くと、アプリがこの画面で開く（stockwatcher://auth-callback#access_token=…）。
 * トークンは src/lib/auth.ts が URL から読んでログインするので、ここでは設定タブへ移るだけ。
 */
export default function AuthCallback() {
  return <Redirect href="/settings" />;
}
