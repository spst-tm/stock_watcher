/**
 * ウィジェットへの書き出し（iOS）。App Group の UserDefaults に JSON を置き、ウィジェットを描き直させる。
 * Expo Go にはこのネイティブモジュールがないので、そのときは何もしない（@bacons/apple-targets が空の実装に落とす）。
 */
import { ExtensionStorage } from '@bacons/apple-targets';

import { WidgetAppGroup, WidgetSnapshotKey, type WidgetSnapshot } from './snapshot';

const storage = new ExtensionStorage(WidgetAppGroup);
let last: string | null = null;

export function writeWidgetSnapshot(snapshot: WidgetSnapshot): void {
  // 時刻以外が同じなら書かない（ウィジェットの描き直しには回数の上限がある）
  const body = JSON.stringify({ ...snapshot, updatedAt: '' });
  if (body === last) return;
  last = body;
  try {
    storage.set(WidgetSnapshotKey, JSON.stringify(snapshot));
    ExtensionStorage.reloadWidget();
  } catch (e) {
    console.warn('ウィジェットに書き出せませんでした', e);
  }
}
