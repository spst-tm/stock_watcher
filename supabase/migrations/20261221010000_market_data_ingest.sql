-- 株価・ニュースの取り込み
--
-- 考え方
--   instruments に取引所・英名・上場中フラグと、履歴の取り込み状態を足す
--   news_items      銘柄ごとの関連ニュース（見出しとリンクだけ保存）。全ユーザー共通、書き込みはバッチのみ
--   ingest_runs     取り込みジョブの実行記録（service_role だけが読む）
--   get_latest_quotes() 直近2本の終値から現在値と前日比を返す
--   pg_cron + pg_net で Edge Functions を定期実行する。接続先と共有シークレットは Vault に置く
--     （Vault に値が無いとジョブは何もしない。ローカルの db reset でも安全）

-- ---------------------------------------------------------------------------
-- 銘柄マスタの拡張
-- ---------------------------------------------------------------------------
alter table public.instruments
  add column name_en text,
  add column exchange text,
  add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now(),
  -- 履歴（過去約400日）を取り込んだ日時。null なら次の取り込みで履歴を取りに行く。
  -- 株式分割を見つけたら null に戻し、調整済みの履歴を取り直す
  add column history_synced_at timestamptz;

comment on column public.instruments.exchange is '日本株: 市場区分（プライム等）、米国株: 取引所（NASDAQ 等）';
comment on column public.instruments.history_synced_at is '過去の日足を取り込んだ日時。null なら次回の取り込みで履歴を取る';

-- 銘柄検索（名前・英名の部分一致）用
create extension if not exists pg_trgm with schema extensions;
create index instruments_name_trgm_idx on public.instruments using gin (name extensions.gin_trgm_ops);
create index instruments_name_en_trgm_idx on public.instruments using gin (name_en extensions.gin_trgm_ops);

-- 取り込み対象 = 誰かがウォッチしている銘柄
create view public.watched_instruments
with (security_invoker = true) as
select i.*
from public.instruments i
where exists (select 1 from public.watches w where w.instrument_id = i.id);

-- ビューは service_role 専用（ユーザーからは他人のウォッチの有無を見せない）
revoke all on public.watched_instruments from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 関連ニュース
-- ---------------------------------------------------------------------------
create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  provider text not null check (provider in ('finnhub', 'google_news')),
  title text not null,
  url text not null,
  source text,
  published_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  unique (instrument_id, url)
);

comment on table public.news_items is '関連ニュース。著作権に配慮して見出し・リンク・配信元だけを保存する';

create index news_items_instrument_published_idx on public.news_items (instrument_id, published_at desc);

alter table public.news_items enable row level security;

create policy "news items are readable by signed-in users"
  on public.news_items for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- 取り込みジョブの実行記録
-- ---------------------------------------------------------------------------
create table public.ingest_runs (
  id bigint generated always as identity primary key,
  job text not null,
  params jsonb not null default '{}'::jsonb,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  summary jsonb,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index ingest_runs_job_started_idx on public.ingest_runs (job, started_at desc);

-- ポリシーなし = service_role 以外は読めない
alter table public.ingest_runs enable row level security;

-- ---------------------------------------------------------------------------
-- 現在値（直近2本の終値）
-- ---------------------------------------------------------------------------
create function public.get_latest_quotes(instrument_ids uuid[])
returns table (instrument_id uuid, date date, close numeric, prev_close numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select ids.id, latest.date, latest.close, prev.close
  from unnest(instrument_ids) as ids (id)
  cross join lateral (
    select p.date, p.close
    from public.daily_prices p
    where p.instrument_id = ids.id
    order by p.date desc
    limit 1
  ) latest
  left join lateral (
    select p.close
    from public.daily_prices p
    where p.instrument_id = ids.id and p.date < latest.date
    order by p.date desc
    limit 1
  ) prev on true;
$$;

grant execute on function public.get_latest_quotes(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 定期実行（pg_cron → pg_net → Edge Functions）
--
-- 本番では SQL エディタで一度だけ次を実行する:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<INGEST_SECRET と同じ値>', 'ingest_secret');
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.invoke_ingest(function_name text, body jsonb default '{}'::jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_url text;
  secret text;
begin
  select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'ingest_secret';
  if base_url is null or secret is null then
    raise notice 'invoke_ingest: project_url / ingest_secret が Vault に無いのでスキップ';
    return null;
  end if;

  return net.http_post(
    url := rtrim(base_url, '/') || '/functions/v1/' || function_name,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ingest-secret', secret),
    body := body,
    timeout_milliseconds := 150000
  );
end;
$$;

revoke all on function private.invoke_ingest(text, jsonb) from public, anon, authenticated;

-- 時刻はすべて UTC
-- 日本株: J-Quants の日足は 16:30 JST ごろ更新。17:00 JST に取り、遅れたとき用に 19:00 JST にもう一度
select cron.schedule('ingest-prices-jp', '0 8 * * 1-5', $$ select private.invoke_ingest('ingest-prices', '{"market":"JP"}') $$);
select cron.schedule('ingest-prices-jp-retry', '0 10 * * 1-5', $$ select private.invoke_ingest('ingest-prices', '{"market":"JP"}') $$);
-- 米国株: 引けは 16:00 ET（夏 20:00 UTC / 冬 21:00 UTC）。どちらでも引け後になる 21:30 UTC（JST 翌 6:30）
select cron.schedule('ingest-prices-us', '30 21 * * 1-5', $$ select private.invoke_ingest('ingest-prices', '{"market":"US"}') $$);
-- ニュース: 3時間ごと
select cron.schedule('ingest-news', '0 */3 * * *', $$ select private.invoke_ingest('ingest-news') $$);
-- 銘柄マスタ: 毎週日曜 5:00 JST
select cron.schedule('sync-instruments-jp', '0 20 * * 6', $$ select private.invoke_ingest('sync-instruments', '{"market":"JP"}') $$);
select cron.schedule('sync-instruments-us', '30 20 * * 6', $$ select private.invoke_ingest('sync-instruments', '{"market":"US"}') $$);
-- 古いデータの掃除: ニュースは 180 日、実行記録は 30 日
select cron.schedule('cleanup-ingest', '0 19 * * *', $$
  delete from public.news_items where published_at < now() - interval '180 days';
  delete from public.ingest_runs where started_at < now() - interval '30 days';
$$);
