/**
 * Web 版がどこで開かれているか（iPhone の Safari のタブか、ホーム画面に追加したアプリか）。
 * iPhone のホーム画面のアプリは Safari とログイン状態・保存データを共有しない。
 */
import { Platform } from 'react-native';

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

/** iPhone / iPad（iPadOS の Safari は Mac と名乗るので、タッチの有無で見分ける） */
export function isIosDevice(): boolean {
  if (!isWeb) return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** ホーム画面に追加したアプリとして開いている */
export function isStandaloneApp(): boolean {
  if (!isWeb) return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone / iPad の Safari のタブで開いている（ホーム画面のアプリではない） */
export function isIosBrowserTab(): boolean {
  return isIosDevice() && !isStandaloneApp();
}
