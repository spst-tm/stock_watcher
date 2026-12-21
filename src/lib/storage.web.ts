// Web: ブラウザの localStorage を使う。静的レンダリング（Node）時は存在しないので undefined。
export const authStorage = typeof window !== 'undefined' ? window.localStorage : undefined;
