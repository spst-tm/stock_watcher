-- 株式ウォッチアプリ 初期スキーマ
--
-- 考え方
--   instruments      銘柄マスタ（日本株・米国株）。全ユーザー共通、書き込みはバッチ（service_role）のみ
--   daily_prices     日足。J-Quants / Finnhub から引け後に取り込む。書き込みはバッチのみ
--   watches          「ユーザー × 銘柄」のウォッチ設定。押し目はここにぶら下げる
--   watchlists       ユーザーが作るリスト（カテゴリ）
--   watchlist_entries リストとウォッチの多対多（1銘柄を複数リストに入れられる）
--   dip_levels       段階的な押し目（1段目、2段目…）
--   alert_events     押し目到達・接近・急落の通知履歴
--
-- ユーザーのデータは RLS で本人だけが読み書きできる。

-- ---------------------------------------------------------------------------
-- 銘柄マスタ
-- ---------------------------------------------------------------------------
create table public.instruments (
  id uuid primary key default gen_random_uuid(),
  market text not null check (market in ('JP', 'US')),
  symbol text not null,
  name text not null,
  currency text not null check (currency in ('JPY', 'USD')),
  created_at timestamptz not null default now(),
  unique (market, symbol)
);

comment on column public.instruments.symbol is '証券コード（日本株: 7203、米国株: AAPL）';

-- ---------------------------------------------------------------------------
-- 日足
-- ---------------------------------------------------------------------------
create table public.daily_prices (
  instrument_id uuid not null references public.instruments (id) on delete cascade,
  date date not null,
  open numeric(14, 4),
  high numeric(14, 4),
  low numeric(14, 4),
  close numeric(14, 4) not null,
  volume bigint,
  primary key (instrument_id, date)
);

-- ---------------------------------------------------------------------------
-- ウォッチ（ユーザー × 銘柄）
-- ---------------------------------------------------------------------------
create table public.watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  instrument_id uuid not null references public.instruments (id) on delete restrict,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, instrument_id)
);

create index watches_instrument_id_idx on public.watches (instrument_id);

-- ---------------------------------------------------------------------------
-- リスト（カテゴリ）
-- ---------------------------------------------------------------------------
create table public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index watchlists_user_id_idx on public.watchlists (user_id, sort_order);

create table public.watchlist_entries (
  watchlist_id uuid not null references public.watchlists (id) on delete cascade,
  watch_id uuid not null references public.watches (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (watchlist_id, watch_id)
);

create index watchlist_entries_watch_id_idx on public.watchlist_entries (watch_id);

-- ---------------------------------------------------------------------------
-- 段階的な押し目
-- ---------------------------------------------------------------------------
create table public.dip_levels (
  id uuid primary key default gen_random_uuid(),
  watch_id uuid not null references public.watches (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  step smallint not null check (step between 1 and 10),
  -- price: 価格 / drawdown_pct: 直近高値からの下落率(%) / moving_average: 移動平均の期間（日）
  kind text not null check (kind in ('price', 'drawdown_pct', 'moving_average')),
  value numeric(14, 4) not null check (value > 0),
  -- この段で買う予定の金額
  budget numeric(14, 2) check (budget is null or budget >= 0),
  reached_at timestamptz,
  created_at timestamptz not null default now(),
  unique (watch_id, step)
);

-- ---------------------------------------------------------------------------
-- アラート履歴
-- ---------------------------------------------------------------------------
create table public.alert_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  watch_id uuid not null references public.watches (id) on delete cascade,
  dip_level_id uuid references public.dip_levels (id) on delete set null,
  kind text not null check (kind in ('dip_reached', 'dip_near', 'sharp_drop')),
  price numeric(14, 4) not null,
  triggered_at timestamptz not null default now(),
  read_at timestamptz
);

create index alert_events_user_id_idx on public.alert_events (user_id, triggered_at desc);

-- ---------------------------------------------------------------------------
-- 他人のウォッチを自分のリストに入れられないようにする
-- ---------------------------------------------------------------------------
create function public.check_entry_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.watchlists w where w.id = new.watchlist_id and w.user_id = new.user_id)
     or not exists (select 1 from public.watches x where x.id = new.watch_id and x.user_id = new.user_id) then
    raise exception 'watchlist and watch must belong to the same user';
  end if;
  return new;
end;
$$;

create trigger watchlist_entries_owner
before insert or update on public.watchlist_entries
for each row execute function public.check_entry_owner();

create function public.check_dip_level_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.watches x where x.id = new.watch_id and x.user_id = new.user_id) then
    raise exception 'watch must belong to the same user';
  end if;
  return new;
end;
$$;

create trigger dip_levels_owner
before insert or update on public.dip_levels
for each row execute function public.check_dip_level_owner();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.instruments enable row level security;
alter table public.daily_prices enable row level security;
alter table public.watches enable row level security;
alter table public.watchlists enable row level security;
alter table public.watchlist_entries enable row level security;
alter table public.dip_levels enable row level security;
alter table public.alert_events enable row level security;

-- 銘柄マスタと日足はログインユーザーなら誰でも読める（書き込みは service_role のみ）
create policy "instruments are readable by signed-in users"
  on public.instruments for select to authenticated using (true);

create policy "daily prices are readable by signed-in users"
  on public.daily_prices for select to authenticated using (true);

-- ユーザーのデータは本人だけ
create policy "own watches" on public.watches
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own watchlists" on public.watchlists
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own watchlist entries" on public.watchlist_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "own dip levels" on public.dip_levels
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- アラートは判定ジョブ（service_role）が作る。本人は読む・既読にするだけ
create policy "read own alerts" on public.alert_events
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "mark own alerts as read" on public.alert_events
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
