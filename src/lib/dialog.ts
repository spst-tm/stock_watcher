import { Alert, Platform } from 'react-native';

/** エラーメッセージを出す（Web では React Native の Alert が動かないので window.alert） */
export function showMessage(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

/** 削除などの確認。OK なら true */
export function confirmDestructive(title: string, message: string, actionLabel = '削除'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'キャンセル', style: 'cancel', onPress: () => resolve(false) },
      { text: actionLabel, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

/** 例外をメッセージにして出す。成功したら true */
export function runOrShowError(fn: () => void): boolean {
  try {
    fn();
    return true;
  } catch (e) {
    showMessage(e instanceof Error ? e.message : String(e));
    return false;
  }
}
