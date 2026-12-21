# デザイントークン

見た目は Robinhood / Coinbase（ダーク基調・ほぼ黒の背景・鮮やかなシグナル色・数字が主役）、
トークンの構造は [Coinbase Design System](https://www.coinbase.com/blog/Coinbase-has-open-sourced-its-design-system)（fg / bg / line の役割別、背景は重なるほど明るく）、
振る舞いの土台は Apple HIG（システムフォント、Dynamic Type、44pt のタップ領域、ライト / ダーク）。
実体は `src/theme/` にあり、画面からは `useTheme()` と `Text` コンポーネント経由で使う。

## 原則
1. **ダーク基調。** 既定の外観はダーク（`DefaultAppearance`）。ライトも同じトークン名で用意してあり、`'system'` にすれば OS に従う。
2. **色は意味にだけ使う。** 有彩色は シグナル色（上昇・下落・押し目到達・押し目接近）と操作色（accent）だけ。背景・文字・線はグレースケール。
3. **数字が主役。** 価格・変化率は等幅数字。いちばん大きい数字（priceHero）は画面に1つ。
4. **形は丸く。** 検索欄・チップ・タブバー・主ボタンはピル、カードとボタンは大きめの角丸。

## カラー（`src/theme/colors.ts`）
| トークン | 用途 | Dark（既定） | Light |
| --- | --- | --- | --- |
| `bg` | 画面 | #0A0B0D | #FFFFFF |
| `bgElevated` | カード・クイックアクション・検索欄 | #141519 | #F7F8F9 |
| `bgElevated2` | チップ・タブバー・銘柄アイコン | #1E2025 | #EEF0F3 |
| `bgElevated3` | 選択中のタブ・押下中 | #2A2D33 | #DEE1E7 |
| `fg` / `fgMuted` / `fgSubtle` | 文字 / 補足 / さらに弱い補足 | #FFF / #8A919E / #5B616E | #0A0B0D / #5B616E / #9AA0AB |
| `fgOnColor` | シグナル色の塗りの上の文字 | #0A0B0D | #FFFFFF |
| `line` / `lineHeavy` | 区切り線 / 枠線 | 灰 16% / 40% | 灰 16% / 40% |
| `accent` | 操作（選択中タブ・リンク） | #2BD9FE（シアン） | #0067C7 |
| `gain` | 上昇 | #00D26A | #00A651 |
| `loss` | 下落 | #FF5A1F（赤橙） | #E5450F |
| `dipReached` | 押し目に到達（買い場） | #B48CFF（紫） | #7A4DE0 |
| `dipNear` | 押し目に接近（3% 以内） | #FFC53D（琥珀） | #B57A00 |
| `*Wash` | 各シグナル色の薄い背景 | 14〜16% | 10〜12% |

- 押し目の色を上昇・下落と別の色相（紫・琥珀）にして、「値動き」と「買い場」を見分けられるようにしている。
- 上昇=緑 / 下落=赤橙 が既定（米国式）。日本式（上昇=赤）は `priceChangeSignal(..., 'redUp')` で切り替えられる。

## 文字（`src/theme/typography.ts`）
サイズと太さは HIG の Dynamic Type（既定サイズ Large）と同じ。行送りは日本語向けに広げている。

| スタイル | サイズ / 行送り | 太さ |
| --- | --- | --- |
| largeTitle | 34 / 44 | Bold |
| title1 | 28 / 36 | Bold |
| title2 | 22 / 30 | Bold |
| title3 | 20 / 28 | Semibold |
| headline | 17 / 24 | Semibold |
| body | 17 / 24 | Regular |
| callout | 16 / 23 | Regular |
| subheadline | 15 / 21 | Regular |
| footnote | 13 / 19 | Regular |
| caption1 | 12 / 17 | Regular |
| caption2 | 11 / 15 | Regular |

数字専用（すべて等幅数字）: `priceHero` 44/52 Bold（ホームの大きな数字・銘柄詳細の現在値）、`priceLarge` 28/34、`priceRow` 17/22 Semibold、`pricePill` 15/20 Bold（価格ピル）、`change` 13/18 Semibold（▲▼ 変化率）。

フォント（`src/theme/fonts.ts`、どちらも SIL Open Font License で同梱）:
- **LINE Seed JP**: 日本語と本文。モダンで少し幾何学的な形で、Robinhood / Coinbase の欧文書体と並べても浮かない。太さは 400 / 700 / 800（Semibold 指定は 700 に寄せる）
- **Inter**: 価格・変化率・銘柄コードなど数字。等幅数字がきれいにそろう
- カスタムフォントは iOS で fontWeight によるファイルの切り替えをしないため、`Text` が太さ → ファミリー名（例: `LINESeedJP_700Bold`）に変換する。`Text` を通さずに RN の Text を使わないこと
- 行送りと字間は HIG の値より日本語向けに少し広げている
- 比較した候補: LINE Seed JP / IBM Plex Sans JP / Zen Kaku Gothic New / Noto Sans JP / M PLUS 1

## 余白・角丸・サイズ（`src/theme/layout.ts`）
- 余白は 4pt グリッド: `xxs 2 / xs 4 / sm 8 / md 12 / lg 16 / xl 20 / xxl 24 / xxxl 32 / huge 48`
- 画面左右の余白 16、最小タップ領域 44、銘柄行 72、銘柄アイコン 40、スパークライン 60×28
- 角丸: `sm 8`（価格ピル）/ `md 12` / `lg 16`（クイックアクション）/ `xl 20`（カード）/ `sheet 28` / `pill`（検索欄・チップ・タブバー）
- 浮いているタブバーの高さ 64。Web の最大幅 680（中央寄せ）
- モーション: 150 / 250 / 350ms、バネは跳ねすぎない設定

## コンポーネント（`src/components/`）
| 名前 | 内容 | 参考 |
| --- | --- | --- |
| `Text` | `variant`（文字スタイル名）と `color`（カラートークン名）を指定する。書体と太さもここで決まる | |
| `Screen` | 見出し行（左に見出し、右にアイコンボタン）＋スクロール | Coinbase |
| `IconButton` | 見出し行の丸いアイコンボタン | Coinbase |
| `QuickActions` | 4つ並びの大きめボタン（銘柄を追加 / 押し目 / リスト / アラート） | Coinbase |
| `SearchField` | ピル型の検索欄 | Coinbase |
| `Chips` | 横に並ぶ選択チップ（リスト切り替え、今後は 1D/1W/1M にも） | 両方 |
| `ListSection` / `ListRow` | 背景に直接置くフラットなリスト、太字のセクション見出し | Robinhood |
| `InstrumentRow` | 銘柄行: アイコン / 銘柄名・押し目の状態 / スパークライン / 価格ピル・前日比 | 両方 |
| `InstrumentAvatar` | 銘柄の丸アイコン。押し目到達は紫、接近は琥珀のリング | |
| `Sparkline` | 小さな折れ線。点線は前日終値 | Robinhood |
| `PricePill` | 価格ピル。±2% 以上動いた日は塗りつぶし、それ以外は枠線 | Robinhood |
| `ChangeText` | ▲ 0.87% / ▼ 1.23% | Coinbase |
| `EmptyState` | データがないときの表示 | |

タブバー: iOS は OS 標準（iOS 26 では Liquid Glass の浮いたタブバー）、Web は同じ形の浮いたピル型（アイコンのみ、選択中は丸い背景＋accent）。

設定タブの下部で、カラーと文字のトークンを確認できる。
