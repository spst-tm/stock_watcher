# プッシュ通知（Web Push）

押し目に到達・接近したときと急落したときに、引け後に通知を出す。Apple Developer Program（有料）は使わず、Web 版の Web Push で届ける。

## どこに届くか

| 端末 | 条件 |
| --- | --- |
| iPhone / iPad | iOS 16.4 以降。Safari で開き、共有ボタン →「ホーム画面に追加」したアイコンから開いたときだけ（Safari のタブのままでは届かない） |
| Mac | Safari / Chrome / Edge / Firefox。ブラウザのままでよい |
| Android・Windows | Chrome / Edge / Firefox |

ネイティブの iOS アプリ（Expo）の通知は APNs が必要なので、ここでは扱わない。ウィジェットもネイティブアプリが必要。

## 使い方（アプリ）

1. iPhone の Safari で https://spst-tm.github.io/stock_watcher/ を開き、共有 →「ホーム画面に追加」
2. ホーム画面のアイコンから開いてログイン
3. 設定 → 通知 →「通知をオンにする」→ 許可
4. 「テスト通知を送る」で届くか確かめる

通知を押すと、その銘柄の画面が開く。4件以上あるときは1通にまとめ、アラート画面を開く。

## 仕組み

```
pg_cron ─┬─ ingest-prices（日足の取り込み）       JP 17:00 / 19:00 JST、US 6:30 JST
         └─ evaluate-alerts（判定と送信）        その 20 分後
                ├─ watches / dip_levels / daily_prices を読む
                ├─ _shared/alerts.ts で判定（アプリの src/lib/alerts.ts・dips.ts と同じ規則）
                ├─ alert_events の履歴で間引く（到達は段ごとに一度、接近は7日に一度、急落は20時間に一度）
                ├─ alert_events に記録
                └─ push_subscriptions の端末へ Web Push（VAPID、@negrel/webpush）
```

- `push_subscriptions`: ブラウザごとの購読。アプリが RLS の範囲で本人の行を登録・削除する。410 / 404 が返った購読と、3回続けて失敗した購読は消す
- `push` 関数: GET で VAPID 公開鍵を返す。POST `{ "action": "test" }` で本人の端末にテスト通知
- `public/sw.js`: 通知を出し、押したら画面を開く Service Worker
- `public/manifest.webmanifest`: ホーム画面に追加したときに全画面のアプリとして開くための設定
- 急落は、その日の日足が取り込めた銘柄だけで判定する（取り込みが止まった日に古い急落を鳴らさない）
- 判定の規則を変えるときは `src/lib/alerts.ts`・`dips.ts` と `supabase/functions/_shared/alerts.ts` の両方を直す。`src/lib/alerts.parity.test.ts` が食い違いを見つける

## 本番への反映（一度だけ）

ユーザーの Mac（`/Users/spst/stock_watcher`、Supabase CLI ログイン済み）で:

```sh
# 1. VAPID 鍵を作って Secrets に入れる（秘密鍵は画面やチャットに出さない）
node scripts/generate-vapid-keys.mjs > /tmp/vapid.json
npx supabase secrets set VAPID_KEYS="$(cat /tmp/vapid.json)"
rm /tmp/vapid.json

# 2. テーブルと cron
npx supabase db push

# 3. 関数
npx supabase functions deploy evaluate-alerts push
```

鍵を作り直すと、登録済みの購読はすべて使えなくなる（各端末で通知をオンにし直す）。

## 手で動かす

```sh
# 判定だけ（記録も送信もしない）
curl -X POST "$SUPABASE_URL/functions/v1/evaluate-alerts" \
  -H "x-ingest-secret: $INGEST_SECRET" -H 'Content-Type: application/json' \
  -d '{"market":"JP","dryRun":true}'
```

## ホーム画面のアプリでのログイン

iPhone のホーム画面に追加したアプリは、Safari とログイン状態（保存データ）を共有しない。メールのリンクは Safari で開くので、リンクだけではホーム画面のアプリにログインできない。

1. ホーム画面のアプリのログイン画面でメールを送る → 届いたリンクを開く（Safari がログインし、設定画面が開く）
2. Safari の設定画面の「ホーム画面のアプリでログイン」で「ログインコードを出す」
3. ホーム画面のアプリに戻り、メールアドレスとコードを入れる

コードは `login-code` 関数が、Safari でログイン済みの本人にだけ発行する（Supabase Auth の email OTP を `admin.generateLink` で作る。メールは送らない）。1 時間有効で 1 回だけ使える。

本番への反映: `npx supabase functions deploy login-code`
