# 株価・ニュースのデータ取得

アプリは株価 API を直接呼ばない。Supabase の Edge Functions が定期実行で取り込み、アプリは Supabase のテーブルを読むだけにする。
API キーをアプリに持たせずに済み、無料枠のリクエスト数も全ユーザーで共有できる。

```
pg_cron ──(pg_net)──▶ Edge Functions ──▶ Yahoo Finance / JPX / Finnhub / Google ニュース（任意: J-Quants, Tiingo）
                           │
                           ▼
          instruments / daily_prices / news_items  ◀── アプリ（SupabaseMarketDataProvider）
```

## データ源（2026-12 時点で確認）

方針: **日本株は無料のデータ源だけで動かす**。米国株も Finnhub の無料キーだけで動く。

| 用途 | データ源 | 費用 | メモ |
| --- | --- | --- | --- |
| 日本株の日足 | Yahoo Finance チャート API（既定） | 無料・キー不要 | 公式 API ではない（下の注意）。分割調整済み。17:00 JST 時点で当日の終値が取れる。2026-12 にクラウドから取得できることを確認 |
| 日本株の銘柄一覧 | [JPX 東証上場銘柄一覧](https://www.jpx.co.jp/markets/statistics-equities/misc/01.html) | 無料・公式 | 月1回更新の Excel（2026-12 に取得して読めることを確認）。プライム・スタンダード・グロース・ETF・REIT を取り込む |
| 日本株のニュース | Google ニュース RSS | 無料 | 公式 API ではない。見出し・リンク・配信元だけ保存 |
| 米国株の当日の四本値 | [Finnhub](https://finnhub.io/) `/quote` | 無料（60 回/分） | 引け後に取ると当日の日足になる。出来高は取れない |
| 米国株の過去の日足 | Yahoo Finance（既定）／ [Tiingo](https://www.tiingo.com/)（キーがあれば） | 無料 | Finnhub の無料枠は `/stock/candle` が使えないため |
| 米国株の銘柄一覧 | Finnhub `/stock/symbol` | 無料 | 主要取引所の普通株・ETF・ADR |
| 米国株のニュース | Finnhub `/company-news` | 無料（北米企業） | |

### 日本株を無料で取るときの注意（Yahoo Finance）
- 公式に公開された API ではないので、予告なく止まったり形が変わったりすることがある。止まったら `ingest_runs` の `failed` に出る
- クラウドの IP から大量に呼ぶと 429 で弾かれやすい。既定で 30 回/分に抑え、ウォッチ中の銘柄だけを取る
- 利用は個人の範囲にとどめる（アプリを公開して不特定多数に配る場合はデータ源を見直す）

### 検討して外した無料の選択肢
- **J-Quants Free**: 直近12週間が取れないので押し目判定に使えない。有料の Light（月 1,650 円）以上にすれば公式で安定する。コードは残してあり、`JP_PRICE_SOURCE=jquants` で切り替えられる
- **Stooq**: 2026年6月からボット対策で CSV が自動取得できなくなった
- **Alpha Vantage**: 無料は 25 回/日で、東証銘柄の対応も不確か
- **kabuステーション API / 立花証券 e支店 API**: 口座と常時起動の PC が必要

## 取り込みジョブ

| ジョブ | Edge Function | いつ（JST） | 内容 |
| --- | --- | --- | --- |
| 日本株の日足 | `ingest-prices` `{"market":"JP"}` | 平日 17:00（19:00 に再実行） | 銘柄ごとに直近1か月を取得（取りこぼしも埋まる）。履歴が無い銘柄と分割があった銘柄は過去2年分 |
| 米国株の日足 | `ingest-prices` `{"market":"US"}` | 火〜土 6:30（米国の引け後） | Finnhub `/quote` を当日の日足として保存。履歴は Tiingo か Yahoo Finance |
| ニュース | `ingest-news` | 3時間ごと | ウォッチされている銘柄ごとに取得。同じ URL は入れ直さない |
| 銘柄マスタ | `sync-instruments` | 日曜 5:00 / 5:30 | 一覧から消えた銘柄は `is_active = false` |
| 指標 | `ingest-fundamentals` | 毎時 40 分 | 配当（直近1年）・売上成長率・自己資本比率・ROE を Yahoo Finance から取得し `instrument_fundamentals` に保存。72 時間より古い銘柄を古い順に、1回 30 銘柄ほど |
| 掃除 | （SQL のみ） | 毎日 4:00 | ニュースは180日、実行記録は30日で削除 |

- 取り込むのは**誰かがウォッチしている銘柄だけ**（`watched_instruments` ビュー）。全銘柄の日足は持たない
- 価格は**分割調整済み**で保存する。分割・併合を見つけたら（Yahoo は分割イベント、J-Quants は調整係数、米国株は前日終値のずれ）その銘柄の履歴を取り直す
- 1回の実行は 120 秒で打ち切る（Edge Functions の無料枠は 150 秒）。残りは次回に回す。目安は日本株 50〜60 銘柄、米国株 100 銘柄ほど
- 実行結果は `ingest_runs` に残る（service_role だけが読める）

### 一覧の指標（カテゴリごと）

| カテゴリ | 見る指標 | 出どころ |
| --- | --- | --- |
| 配当 | 配当利回り（直近1年の配当 ÷ 現在値）・年間配当 | Yahoo チャート API の `events=div` |
| 優待 | 優待の内容・必要株数とその金額 | 無料の API が無いので `src/lib/perks.ts` に手で持つ（テンプレートの20銘柄） |
| ハイグロース | 売上成長率（直近四半期の前年同期比、無ければ前年比）・ROE | Yahoo `fundamentals-timeseries`（キー不要） |
| 安定 | 自己資本比率・値動きの大きさ（1年の日次変動の年率） | 自己資本比率は Yahoo、値動きはアプリが日足から計算 |

ロゴは Financial Modeling Prep の公開画像（`https://financialmodelingprep.com/image-stock/<ティッカー>.png`、キー不要）。無い銘柄はコードの文字に戻す。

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
- Finnhub（米国株）: https://finnhub.io/register で無料登録。必要なキーはこれだけ
- 日本株はキー不要
- Tiingo（任意）: https://www.tiingo.com/ で無料登録。米国株の履歴を公式の API で取りたいとき
- J-Quants（任意）: 有料プランを契約したときだけ

### 2. Edge Functions にシークレットを入れる
```bash
cp supabase/functions/.env.example supabase/functions/.env   # 値を書き込む（git に入らない）
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy ingest-prices ingest-news sync-instruments ingest-fundamentals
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
curl -X POST $URL/ingest-fundamentals -H "$H"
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
