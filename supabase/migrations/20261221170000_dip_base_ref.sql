-- 下落率の押し目の基準を銘柄ごとに選べるようにする（1年高値・半年高値・3年高値・200日移動平均）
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
