# 株価・ニュースのデータ取得

アプリは株価 API を直接呼ばない。Supabase の Edge Functions が定期実行で取り込み、アプリは Supabase のテーブルを読むだけにする。
API キーをアプリに持たせずに済み、無料枠のリクエスト数も全ユーザーで共有できる。

```
pg_cron ──(pg_net)──▶ Edge Functions ──▶ J-Quants / Finnhub / Tiingo / Google ニュース
                           │
                           ▼
          instruments / daily_prices / news_items  ◀── アプリ（SupabaseMarketDataProvider）
```

## データ源（2026-12 時点で確認）

| 用途 | データ源 | 無料で使えるか | メモ |
| --- | --- | --- | --- |
| 日本株の日足 | [J-Quants API V2](https://jpx-jquants.com/ja) | **実用には Light 以上（月 1,650 円）** | Free は直近12週間が取れないので、押し目判定には使えない。毎営業日 16:30 JST ごろ更新 |
| 日本株の銘柄一覧 | J-Quants `/equities/master` | Free でも可 | プライム・スタンダード・グロースのみ取り込む |
| 米国株の当日の四本値 | [Finnhub](https://finnhub.io/) `/quote` | 無料（60 回/分） | 引け後に取ると当日の日足になる。出来高は取れない |
| 米国株の過去の日足 | [Tiingo](https://www.tiingo.com/) | 無料（個人利用・再配布不可） | Finnhub の無料枠は `/stock/candle` が使えないため。任意。無ければ履歴は日々貯まる |
| 米国株の銘柄一覧 | Finnhub `/stock/symbol` | 無料 | 主要取引所の普通株・ETF・ADR |
| 米国株のニュース | Finnhub `/company-news` | 無料（北米企業） | |
| 日本株のニュース | Google ニュース RSS | 無料 | 公式 API ではない。見出し・リンク・配信元だけ保存 |

J-Quants のプラン（税込・月額）: Free 0 円（2年分、直近12週を除く）／Light 1,650 円（5年分）／Standard 3,300 円（10年分）／Premium 16,500 円（20年分）。
レート制限は Free 5 / Light 60 / Standard 120 / Premium 500 回/分。日足と銘柄一覧だけなら Light で足りる。

## 取り込みジョブ

| ジョブ | Edge Function | いつ（JST） | 内容 |
| --- | --- | --- | --- |
| 日本株の日足 | `ingest-prices` `{"market":"JP"}` | 平日 17:00（19:00 に再実行） | 保存済みの最新日の翌日から今日までを日付指定で取得。履歴が無い銘柄は過去約400日分を取る |
| 米国株の日足 | `ingest-prices` `{"market":"US"}` | 火〜土 6:30（米国の引け後） | Finnhub `/quote` を当日の日足として保存。Tiingo のキーがあれば履歴も取る |
| ニュース | `ingest-news` | 3時間ごと | ウォッチされている銘柄ごとに取得。同じ URL は入れ直さない |
| 銘柄マスタ | `sync-instruments` | 日曜 5:00 / 5:30 | 一覧から消えた銘柄は `is_active = false` |
| 掃除 | （SQL のみ） | 毎日 4:00 | ニュースは180日、実行記録は30日で削除 |

- 取り込むのは**誰かがウォッチしている銘柄だけ**（`watched_instruments` ビュー）。全銘柄の日足は持たない
- 価格は**分割調整済み**で保存する。分割・併合を見つけたら（J-Quants は調整係数、米国株は前日終値のずれ）その銘柄の履歴を取り直す
- 1回の実行は 120 秒で打ち切る（Edge Functions の無料枠は 150 秒）。残りは次回に回す。目安は米国株 100 銘柄ほど
- 実行結果は `ingest_runs` に残る（service_role だけが読める）

## アプリからの使い方

`src/lib/market-data/types.ts` の `MarketDataProvider` / `NewsProvider` を `src/lib/market-data/supabase.ts` の `SupabaseMarketDataProvider` が実装している。

```ts
import { supabase } from '@/lib/supabase';
import { SupabaseMarketDataProvider } from '@/lib/market-data/supabase';

const provider = new SupabaseMarketDataProvider(supabase!);
await provider.searchInstruments('トヨタ');                    // 銘柄検索（コード前方一致・名前部分一致）
await provider.getQuotes(instruments);                         // 直近2本の終値から現在値と前日比
await provider.getDailyBars(instrument, { from: '2026-01-01' }); // 日足（昇順）
await provider.getNews(instruments, { limit: 30 });             // 関連ニュース（新しい順）
```

`getQuotes` は引け後の終値ベース。ザラ場中のリアルタイム値はフェーズ3で検討する。

## セットアップ

### 1. API キーを用意する
- J-Quants: https://jpx-jquants.com/ で登録し、ダッシュボードで API キーを発行（Light 以上を推奨）
- Finnhub: https://finnhub.io/register で無料登録
- Tiingo（任意）: https://www.tiingo.com/ で無料登録

### 2. Edge Functions にシークレットを入れる
```bash
cp supabase/functions/.env.example supabase/functions/.env   # 値を書き込む（git に入らない）
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy ingest-prices ingest-news sync-instruments
```

### 3. 定期実行をつなぐ
マイグレーション（`npx supabase db push`）で pg_cron のジョブは登録される。接続先と共有シークレットを Vault に入れると動き出す。
SQL エディタで一度だけ実行する:
```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<INGEST_SECRET と同じ値>', 'ingest_secret');
```

### 4. 初回の取り込み
```bash
URL=https://<project-ref>.supabase.co/functions/v1
H="x-ingest-secret: <INGEST_SECRET>"
curl -X POST $URL/sync-instruments -H "$H" -d '{"market":"JP"}'
curl -X POST $URL/sync-instruments -H "$H" -d '{"market":"US"}'
curl -X POST $URL/ingest-prices    -H "$H" -d '{"market":"JP"}'
curl -X POST $URL/ingest-prices    -H "$H" -d '{"market":"US"}'
curl -X POST $URL/ingest-news      -H "$H"
```

### ローカル
```bash
npx supabase start
npx supabase functions serve --env-file supabase/functions/.env
curl -X POST http://127.0.0.1:54321/functions/v1/ingest-prices -H "x-ingest-secret: <INGEST_SECRET>" -d '{"market":"JP"}'
```

## テスト
Edge Functions は Deno で動く。API の応答を DB の形に変換する部分に単体テストがある。
```bash
cd supabase/functions
deno test --allow-read _shared/
deno check **/*.ts
```
