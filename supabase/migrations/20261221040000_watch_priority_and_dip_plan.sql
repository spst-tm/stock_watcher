-- ウォッチの優先度・基準価格と、押し目の段ごとの予定株数・状態（Issue #2, #3）
--
-- もとは 20261221020000 だったが、本番では同じ番号で api_grants が適用済みのため
-- この内容が適用されていなかった。番号を付け直し、何度流しても安全な書き方にしている。

-- ウォッチ: 優先度と、下落率で決める押し目の基準価格（null なら直近52週高値）
alter table public.watches
  add column if not exists priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  add column if not exists base_price numeric(14, 4) check (base_price is null or base_price > 0);

-- 押し目: 予算は「押し目の価格 × 予定株数」で出すので、金額ではなく株数を持つ
alter table public.dip_levels
  drop column if exists budget,
  add column if not exists shares integer check (shares is null or shares > 0),
  -- 到達は株価から判定する（reached_at）。ユーザーが決めるのは未購入・購入済み・スキップ
  add column if not exists status text not null default 'pending' check (status in ('pending', 'bought', 'skipped')),
  -- 購入済みにしたときの実際の取得単価
  add column if not exists bought_price numeric(14, 4) check (bought_price is null or bought_price > 0);

comment on column public.watches.base_price is '下落率の押し目の基準価格。null なら直近52週高値';
comment on column public.dip_levels.status is 'pending: 未購入 / bought: 購入済み / skipped: スキップ。到達は reached_at で表す';
