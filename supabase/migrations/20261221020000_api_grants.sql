-- Data API ロールへの権限
--
-- 本番には 20261221020000 として適用済み（この番号のまま残す）。
--
-- 新しい Supabase プロジェクトは public に作ったテーブルを自動で API に公開しない
-- （auto_expose_new_tables = false 相当）。権限を明示的に付ける。
-- 行ごとの制限は各テーブルの RLS がそのまま効く。anon（未ログイン）には何も付けない。

-- 取り込みジョブ（Edge Functions）は service_role で全テーブルを読み書きする
grant usage on schema public to service_role, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- 今後のマイグレーションで作るテーブルも service_role から使えるようにする
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- ログインユーザー（アプリ）
-- 共有データは読むだけ
grant select on public.instruments, public.daily_prices, public.news_items to authenticated;
-- 自分のデータは読み書き（RLS で本人の行だけ）
grant select, insert, update, delete on public.watches, public.watchlists, public.watchlist_entries, public.dip_levels
  to authenticated;
-- アラートは読む・既読にするだけ
grant select, update (read_at) on public.alert_events to authenticated;
grant execute on function public.get_latest_quotes(uuid[]) to authenticated;

-- watched_instruments と ingest_runs は service_role 専用（authenticated / anon には付けない）
revoke all on public.watched_instruments, public.ingest_runs from anon, authenticated;
