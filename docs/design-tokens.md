# デザイントークン

Apple HIG をベースに、Robinhood / Coinbase のように「数字が主役」の UI にするためのトークン。
実体は `src/theme/` にあり、画面からは `useTheme()` と `Text` コンポーネント経由で使う。

## 原則
1. **色は意味にだけ使う。** 有彩色は「上昇・下落・押し目到達・押し目接近・押し目ライン」のシグナル色と、操作色（tint）だけ。背景・文字・区切り線は HIG のグレースケール。
2. **数字は等幅。** 価格・変化率は `tabular-nums`。桁がそろい、値が変わってもガタつかない。
3. **OS 標準に寄せる。** iOS はネイティブのタブバー（iOS 26 では Liquid Glass）とシステムフォント。Web は同じ見た目に寄せる。
4. **ライト / ダーク両対応。** すべての色トークンに両方の値がある。

## カラー（`src/theme/colors.ts`）
| トークン | 用途 | Light | Dark |
| --- | --- | --- | --- |
| `background` / `backgroundGrouped` | 画面背景 | #FFFFFF / #F2F2F7 | #000000 / #000000 |
| `backgroundGroupedElevated` | カード・リスト | #FFFFFF | #1C1C1E |
| `label` / `labelSecondary` / `labelTertiary` | 文字 | 黒 / 60% / 30% | 白 / 60% / 30% |
| `separator` | 区切り線 | rgba(60,60,67,.29) | rgba(84,84,88,.65) |
| `tint` | ボタン・リンク・選択中タブ | systemBlue #007AFF | #0A84FF |
| `gain` | 上昇 | systemGreen #34C759 | #30D158 |
| `loss` | 下落 | systemRed #FF3B30 | #FF453A |
| `dipReached` | 押し目に到達 | systemOrange #FF9500 | #FF9F0A |
| `dipNear` | 押し目に接近（3%以内） | systemYellow #FFCC00 | #FFD60A |
| `dipLine` | チャートの押し目ライン | systemIndigo #5856D6 | #5E5CE6 |

- 黄・橙は白背景で文字にすると読みにくいので、**ドットや塗りに使い、文字色には使わない**。
- 上昇=緑 / 下落=赤 が既定（米国式）。日本式（上昇=赤）は `priceChangeColor(..., 'redUp')` で切り替えられる。設定画面に出す想定。

## 文字（`src/theme/typography.ts`）
HIG の Dynamic Type（既定サイズ Large）と同じサイズ・行送り・字間。

| スタイル | サイズ / 行送り | 太さ |
| --- | --- | --- |
| largeTitle | 34 / 41 | Bold |
| title1 | 28 / 34 | Bold |
| title2 | 22 / 28 | Bold |
| title3 | 20 / 25 | Semibold |
| headline | 17 / 22 | Semibold |
| body | 17 / 22 | Regular |
| callout | 16 / 21 | Regular |
| subheadline | 15 / 20 | Regular |
| footnote | 13 / 18 | Regular |
| caption1 | 12 / 16 | Regular |
| caption2 | 11 / 13 | Regular |

数字専用（すべて等幅数字）: `priceHero` 40/48 Bold（銘柄詳細の現在値）、`priceLarge` 28/34、`priceRow` 17/22 Semibold（リストの価格）、`change` 15/20 Medium（変化率）。

フォント: iOS はシステムフォント（SF Pro ＋ヒラギノ角ゴ）。Web は `-apple-system → Hiragino Sans → Noto Sans JP`。

## 余白・角丸・サイズ（`src/theme/layout.ts`）
- 余白は 4pt グリッド: `xxs 2 / xs 4 / sm 8 / md 12 / lg 16 / xl 20 / xxl 24 / xxxl 32 / huge 48`
- 画面左右の余白 16、最小タップ領域 44、リスト行 44（銘柄行は 64）
- 角丸: `sm 6`（ピル）/ `md 10` / `lg 12`（カード・リスト）/ `xl 16` / `sheet 24`
- Web の最大幅 680（中央寄せ）
- モーション: 150 / 250 / 350ms、バネは跳ねすぎない設定

## コンポーネント（`src/components/`）
- `Text`: `variant`（上のスタイル名）と `color`（カラートークン名）を指定する
- `Screen`: 大見出し＋グループ化背景＋スクロール
- `ListSection` / `ListRow`: iOS のインセットグループ化リスト
- `InstrumentRow`: 銘柄行（銘柄名・コード・次の押し目まで / 現在値・前日比）
- `ChangePill`: 前日比のピル
- `EmptyState`: データがないときの表示

設定タブの下部で、カラーと文字のトークンを実機で確認できる。
