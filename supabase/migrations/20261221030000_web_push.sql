-- Web Push 通知（ホーム画面に追加した Web 版へ、押し目到達・接近・急落を知らせる）
--
-- 考え方
--   push_subscriptions  ブラウザ（端末）ごとの購読情報。本人だけが登録・削除できる
--   alert_events        通知の文面に使う押し目の段・価格・率と、送った日時を足す
--   evaluate-alerts     株価の取り込みが終わるころに pg_cron から呼び、判定と送信をする
--
-- この Supabase プロジェクトは新しいテーブルを自動で API に公開しないので、GRANT を明示する。

-- ---------------------------------------------------------------------------
-- 購読
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- ブラウザの PushSubscription（endpoint と keys.p256dh / keys.auth）
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  -- 設定画面に出す端末の目安（「iPhone」など）
  device_label text,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  -- 送信に続けて失敗した回数。410 / 404（購読が無くなった）ならその場で行を消す
  failure_count integer not null default 0
);

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- ---------------------------------------------------------------------------
-- アラート履歴に、通知の文面と送信状況を足す
-- ---------------------------------------------------------------------------
alter table public.alert_events
  add column step smallint,
  add column target_price numeric(14, 4),
  -- 到達・接近は押し目までの距離、急落は前日比（0.012 = 1.2%）
  add column rate numeric(10, 6),
  -- 判定に使った日足の日付
  add column price_date date,
  add column pushed_at timestamptz;

create index alert_events_watch_id_idx on public.alert_events (watch_id, triggered_at desc);

grant select, update on public.alert_events to authenticated;
grant all on public.alert_events to service_role;

-- ---------------------------------------------------------------------------
-- 定期実行: 株価の取り込み（20261221010000 の cron）の 20 分後に判定する
--   日本株 17:00 / 19:00 JST の取り込み → 17:20 / 19:20 JST
--   米国株 6:30 JST の取り込み → 6:50 JST
-- 同じ条件は二度鳴らさない（alert_events で間引く）ので、再試行の回でも重ならない
-- ---------------------------------------------------------------------------
select cron.schedule('evaluate-alerts-jp', '20 8 * * 1-5', $$ select private.invoke_ingest('evaluate-alerts', '{"market":"JP"}') $$);
select cron.schedule('evaluate-alerts-jp-retry', '20 10 * * 1-5', $$ select private.invoke_ingest('evaluate-alerts', '{"market":"JP"}') $$);
select cron.schedule('evaluate-alerts-us', '50 21 * * 1-5', $$ select private.invoke_ingest('evaluate-alerts', '{"market":"US"}') $$);

-- 古い履歴の掃除（1 年）
select cron.schedule('cleanup-alerts', '10 19 * * *', $$
  delete from public.alert_events where triggered_at < now() - interval '365 days' and kind <> 'dip_reached';
$$);
