-- ローカル開発用の銘柄マスタ（`npx supabase db reset` で投入される）
insert into public.instruments (market, symbol, name, currency) values
  ('JP', '7203', 'トヨタ自動車', 'JPY'),
  ('JP', '6758', 'ソニーグループ', 'JPY'),
  ('JP', '8306', '三菱UFJフィナンシャル・グループ', 'JPY'),
  ('JP', '9984', 'ソフトバンクグループ', 'JPY'),
  ('US', 'AAPL', 'Apple', 'USD'),
  ('US', 'NVDA', 'NVIDIA', 'USD'),
  ('US', 'MSFT', 'Microsoft', 'USD'),
  ('US', 'GOOGL', 'Alphabet', 'USD')
on conflict (market, symbol) do nothing;
