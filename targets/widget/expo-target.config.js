/**
 * ウォッチのウィジェット（iPhone のホーム画面。同じ Apple ID の Mac ではデスクトップと通知センターにも置ける）。
 * 色・余白・文字は SPICA の SpicaTokens.swift（scripts/copy-spica-swift.mjs が写す）を使う。
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'WatchWidget',
  displayName: 'ウォッチ',
  bundleIdentifier: '.widget',
  // containerBackground とインタラクティブなウィジェット、Mac への表示（iPhone ウィジェット）が iOS 17 から
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: {
    // アプリと同じ App Group（src/lib/widget/snapshot.ts の WidgetAppGroup）
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
