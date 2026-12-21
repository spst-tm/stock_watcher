import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json に、ビルド時の環境変数で変わる設定だけを足す。
 * - EXPO_BASE_URL: Web 版をサブパスで公開するとき（GitHub Pages は /stock_watcher）
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
