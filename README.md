# stock_watcher

買いたい銘柄を、買いたい価格で、迷わず買うための個人用株式ウォッチアプリ。

- 構想: [docs/concept.md](docs/concept.md)
- デザイントークン: [docs/design-tokens.md](docs/design-tokens.md)
- 株価・ニュースのデータ取得: [docs/data-sources.md](docs/data-sources.md)

## 主な機能（予定）
- ウォッチリスト／カテゴリ分け（1銘柄を複数リストに入れられる）
- 段階的な押し目（絶対価格・下落率・移動平均線で複数段を設定、予算と平均取得単価を試算）
- アラート（押し目到達・接近・急落）
- 関連ニュース・適時開示の自動収集

## 技術構成
| | |
| --- | --- |
| アプリ | Expo SDK 58（React Native）＋ Expo Router。iOS と Web を1つのコードで作る |
| バックエンド | Supabase（Postgres・認証・RLS・Edge Functions・pg_cron） |
| データ | 日本株 Yahoo Finance＋JPX 銘柄一覧（無料）、米国株 Finnhub、ニュース Google ニュース RSS / Finnhub |
| デザイン | Apple HIG ベースの独自トークン（`src/theme/`） |

```
src/
  app/          画面（Expo Router のルート）。ウォッチ / アラート / ニュース / 設定 の4タブ
  components/   共通コンポーネント（Text, Screen, ListSection, InstrumentRow など）
  theme/        デザイントークン（色・文字・余白）と useTheme()
  lib/          Supabase クライアント、型、数値の整形
  lib/market-data/ 株価・ニュースの取得口（MarketDataProvider と Supabase 実装）
  data/         画面確認用のサンプルデータ（API につないだら消す）
supabase/
  migrations/   DB スキーマ（RLS 込み）と定期実行の登録
  functions/    取り込み用 Edge Functions（Deno）
  seed.sql      ローカル開発用の銘柄マスタ
```

## 開発の始め方
必要なもの: Node.js 22 以上。iOS 実機で見るなら Expo Go アプリ。

```bash
npm install
npm run web      # ブラウザで開く
npm start        # QR コードを iPhone のカメラで読むと Expo Go で開く
```

Supabase なしでも、サンプルデータで画面は動きます。

### Supabase につなぐ
ローカルで動かす場合（Docker が必要）:
```bash
npx supabase start          # ローカルの Supabase を起動。API URL と Publishable key が表示される
npx supabase db reset       # マイグレーションと seed.sql を流し直す
cp .env.example .env.local  # 表示された値を書き込む
```

クラウドの Supabase を使う場合は、ダッシュボードでプロジェクトを作り、`npx supabase link` → `npx supabase db push` でスキーマを反映し、API Keys ページの URL と Publishable key を `.env.local` に書きます。

## よく使うコマンド
```bash
npm run typecheck   # 型チェック
npm run lint        # ESLint
npm run build:web   # Web の静的ビルド（dist/）
```

## ステータス
フェーズ0（開発の土台づくり）。
