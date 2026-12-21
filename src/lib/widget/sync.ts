/** ウィジェットへの書き出し。ウィジェットがあるのは iOS だけなので、ほかでは何もしない（sync.ios.ts） */
import type { WidgetSnapshot } from './snapshot';

export function writeWidgetSnapshot(_snapshot: WidgetSnapshot): void {}
