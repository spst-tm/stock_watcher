-- 下落率の押し目の基準を銘柄ごとに選べるようにする（1年高値・半年高値・3年高値・200日移動平均）。
-- あわせて、押し目の既定を5段にする（既定の3段のままの銘柄に 4・5 段目を足す）
--
-- base_price（自分で決めた基準価格）が入っていればそちらが優先。null のとき base_ref で決める。
-- 既定は high_1y（これまでの「52週高値」と同じ）。
-- 3年高値のために、取り込み済みの銘柄の日足を3年分以上に取り直す（history_synced_at を空にすると、
-- 次からの ingest-prices が1回20銘柄ずつ過去5年分を取り直す）。
-- 何度流しても安全な書き方にしている。

alter table public.watches
  add column if not exists base_ref text not null default 'high_1y'
    check (base_ref in ('high_1y', 'high_6m', 'high_3y', 'sma_200'));

comment on column public.watches.base_ref is
  '下落率の押し目の基準（base_price が null のとき）。high_1y: 1年高値 / high_6m: 半年高値 / high_3y: 3年高値 / sma_200: 200日移動平均';

-- 3年分の日足をまだ持っていない銘柄だけ、履歴を取り直す
update public.instruments i
set history_synced_at = null
where i.history_synced_at is not null
  and not exists (
    select 1 from public.daily_prices p
    where p.instrument_id = i.id and p.date <= current_date - interval '3 years'
  );

-- 押し目の既定を5段（−10 / −20 / −30 / −50 / −70%）に増やす。
-- 既定の3段（下落率 10 / 20 / 30% のまま、ほかの段なし）の銘柄にだけ 4・5 段目を足す。自分で変えた銘柄には触らない
insert into public.dip_levels (watch_id, user_id, step, kind, value)
select w.id, w.user_id, d.step, 'drawdown_pct', d.value
from public.watches w
cross join (values (4, 50), (5, 70)) as d (step, value)
where (
    select array_agg(x.kind || ':' || x.value::numeric(14, 4)::text || ':' || x.step order by x.step)
    from public.dip_levels x
    where x.watch_id = w.id
  ) = array['drawdown_pct:10.0000:1', 'drawdown_pct:20.0000:2', 'drawdown_pct:30.0000:3']
on conflict (watch_id, step) do nothing;
