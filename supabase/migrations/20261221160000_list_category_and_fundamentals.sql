-- リストのカテゴリと色、銘柄の指標（配当・売上成長・財務）、押し目の既定の3段
--
-- ウォッチの一覧で、カテゴリごとに見る指標を変える:
--   dividend 配当 → 配当利回り / perks 優待 → 優待内容と必要株数（アプリ内のデータ）
--   growth ハイグロース → 売上成長率 / stable 安定 → 自己資本比率・値動きの大きさ
-- あわせて、押し目がまだ1段も無いウォッチに既定の3段（52週高値から −10% / −20% / −30%）を入れる。
-- 何度流しても安全な書き方にしている。

-- ---------------------------------------------------------------------------
-- リストのカテゴリ（null は「なし」。アプリはリスト名から推測して表示する）
-- ---------------------------------------------------------------------------
alter table public.watchlists
  add column if not exists category text check (category is null or category in ('dividend', 'perks', 'growth', 'stable'));

-- リストの目印の色（SPICA の表現色 spark-* の名前。null は色なし）
alter table public.watchlists
  add column if not exists color text check (color is null or color in ('orange', 'yellow', 'lime', 'cyan', 'blue', 'violet', 'pink'));

-- テンプレートから作ったリストには、アプリのテンプレートと同じカテゴリと色を入れる（決めてあるものには触らない）
update public.watchlists w
set category = coalesce(w.category, t.category), color = coalesce(w.color, t.color)
from (values
  ('米国株 最先端テック', 'growth', 'violet'),
  ('米国株 FANG系', 'growth', 'blue'),
  ('米国株 大手', 'stable', 'cyan'),
  ('レバレッジETF', null, 'orange'),
  ('日本 優待株', 'perks', 'pink'),
  ('日本 安定高配当株', 'dividend', 'yellow')
) as t (name, category, color)
where w.name = t.name and (w.category is null or w.color is null);

comment on column public.watchlists.category is 'dividend: 配当 / perks: 優待 / growth: ハイグロース / stable: 安定。null はなし';

-- ---------------------------------------------------------------------------
-- 銘柄の指標（ingest-fundamentals が Yahoo Finance から取り込む）
-- ---------------------------------------------------------------------------
create table if not exists public.instrument_fundamentals (
  instrument_id uuid primary key references public.instruments (id) on delete cascade,
  dividend_ttm numeric(18, 6),
  revenue_growth numeric(12, 4),
  revenue_growth_basis text check (revenue_growth_basis is null or revenue_growth_basis in ('quarter', 'year')),
  revenue_as_of date,
  equity_ratio numeric(8, 4),
  roe numeric(10, 4),
  financials_as_of date,
  updated_at timestamptz not null default now()
);

comment on table public.instrument_fundamentals is '銘柄の指標。配当利回りは株価で変わるのでアプリが dividend_ttm ÷ 現在値で出す';
comment on column public.instrument_fundamentals.dividend_ttm is '直近1年の1株配当の合計（銘柄の通貨、分割調整済み）';
comment on column public.instrument_fundamentals.revenue_growth is '売上成長率（0.25 = +25%）。quarter: 直近四半期の前年同期比 / year: 前年比';
comment on column public.instrument_fundamentals.equity_ratio is '自己資本比率（自己資本 ÷ 総資産）';
comment on column public.instrument_fundamentals.roe is 'ROE（純利益 ÷ 自己資本）';

alter table public.instrument_fundamentals enable row level security;

drop policy if exists "fundamentals are readable by signed-in users" on public.instrument_fundamentals;
create policy "fundamentals are readable by signed-in users"
  on public.instrument_fundamentals for select to authenticated using (true);

-- 本番は新しいテーブルを自動で API に公開しないので、明示的に付ける（20261221020000_api_grants と同じ考え方）
grant select on public.instrument_fundamentals to authenticated;
grant select, insert, update, delete on public.instrument_fundamentals to service_role;

-- ---------------------------------------------------------------------------
-- 押し目の既定の3段（アプリの DefaultDipDrawdowns と同じ）。段が1つでもあるウォッチには触らない
-- ---------------------------------------------------------------------------
insert into public.dip_levels (watch_id, user_id, step, kind, value)
select w.id, w.user_id, d.step, 'drawdown_pct', d.value
from public.watches w
cross join (values (1, 10), (2, 20), (3, 30)) as d (step, value)
where not exists (select 1 from public.dip_levels x where x.watch_id = w.id)
on conflict (watch_id, step) do nothing;

-- ---------------------------------------------------------------------------
-- 定期実行: 毎時 40 分に、古い銘柄から少しずつ取り直す
-- ---------------------------------------------------------------------------
select cron.unschedule('ingest-fundamentals')
where exists (select 1 from cron.job where jobname = 'ingest-fundamentals');

select cron.schedule('ingest-fundamentals', '40 * * * *', $$ select private.invoke_ingest('ingest-fundamentals') $$);
