// iOS / Android: expo-sqlite が提供する localStorage 互換 API でセッションを保存する
import 'expo-sqlite/localStorage/install';

export const authStorage = globalThis.localStorage;
