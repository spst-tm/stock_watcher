// SPICA の Swift トークン（@spst-tm/spica/dist/ios/SpicaTokens.swift）をウィジェットのターゲットに写す。
// SPICA が正なので、写した先は git に入れない（.gitignore）。npm install のたびに最新にそろう。
import { copyFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const target = join(root, 'targets/widget/SpicaTokens.swift');

let source;
try {
  source = require.resolve('@spst-tm/spica/ios/SpicaTokens.swift');
} catch {
  source = join(root, 'node_modules/@spst-tm/spica/dist/ios/SpicaTokens.swift');
}
if (!existsSync(source)) {
  console.warn('SPICA の SpicaTokens.swift が見つからないので、ウィジェットのトークンを写せませんでした');
  process.exit(0);
}
copyFileSync(source, target);
