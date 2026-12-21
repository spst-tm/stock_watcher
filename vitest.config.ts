import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// ロジック（src/lib）の単体テスト。React Native の画面はテストしない
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
