# stock_watcher

買いたい銘柄を、買いたい価格で、迷わず買うための個人用株式ウォッチアプリ。

- 構想: [docs/concept.md](docs/concept.md)
- デザイントークン: [docs/design-tokens.md](docs/design-tokens.md)
- 株価・ニュースのデータ取得: [docs/data-sources.md](docs/data-sources.md)
- プッシュ通知（Web Push）: [docs/push-notifications.md](docs/push-notifications.md)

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
  app/
    (tabs)/     下部タブ: ウォッチ / アラート / ニュース / 設定
    watch/[id]/ 銘柄の詳細（押し目・試算・リスト・メモ）と押し目の編集
    search.tsx  銘柄を探して追加
    lists.tsx   リストの作成・名前変更・並べ替え・削除
  components/   共通コンポーネント（Text, Screen, ListSection, InstrumentRow, form など）
  theme/        デザイントークン（色・文字・余白）と useTheme()
  hooks/        useMarketData / useWatchSnapshots（株価と押し目の表示用データ）
  lib/
    market-data/  株価・ニュースの取得口（MarketDataProvider）とモック・Supabase 実装
    watch-store/  ウォッチリストの状態と操作（端末に保存）
    dips.ts       段階的な押し目の計算（価格・距離・予算・平均取得単価）
    alerts.ts     押し目到達・接近・急落の判定と間引き（判定ジョブでも使う）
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

Supabase なしでも、モックの株価とお試しのウォッチリストで画面は動きます。ウォッチリストは端末に保存され、設定画面から「お試しデータに戻す」「すべて消す」ができます。

### Supabase につなぐ
ローカルで動かす場合（Docker が必要）:
```bash
npx supabase start          # ローカルの Supabase を起動。API URL と Publishable key が表示される
npx supabase db reset       # マイグレーションと seed.sql を流し直す
cp .env.example .env.local  # 表示された値を書き込む
```

クラウドの Supabase を使う場合は、ダッシュボードでプロジェクトを作り、`npx supabase link` → `npx supabase db push` でスキーマを反映し、API Keys ページの URL と Publishable key を `.env.local` に書きます。

### ログインと同期（iPhone と Web で同じウォッチリスト）
- ログインはメールに届く確認コード（パスワードなし）。初めてのメールアドレスならその場でアカウントができます。
- Supabase ダッシュボードの **Authentication → Emails → Magic Link** のテンプレートに `{{ .Token }}` を入れてください（コードがメールに載るようにするため）。例: `<p>ログインコード: <strong>{{ .Token }}</strong></p>`
- ログイン前はモックの株価とお試しデータ（端末内だけ）。ログインすると株価は Supabase の実データになり、ウォッチリストは Supabase に保存されます。
- 初めてログインしたとき Supabase 側が空なら、端末で作ったウォッチリストを引き継ぎます（お試しデータのままなら引き継ぎません）。

### Web 版の公開
main に入るたびに GitHub Actions（`.github/workflows/deploy-web.yml`）がビルドして GitHub Pages に公開します: https://spst-tm.github.io/stock_watcher/
初回だけ、リポジトリの Settings → Pages → Build and deployment の Source を「GitHub Actions」にしてください。

## よく使うコマンド
```bash
npm run typecheck   # 型チェック
npm run lint        # ESLint
npm test            # ロジック（src/lib）の単体テスト（Vitest）
npm run build:web   # Web の静的ビルド（dist/）
```

## ステータス
フェーズ0（開発の土台づくり）。
