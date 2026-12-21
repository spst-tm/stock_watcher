# デザイントークン（SPICA）

このアプリの見た目と文言は **SPICA**（[spst-tm/design-system](https://github.com/spst-tm/design-system)）に従う。
SPICA がマスターで、このアプリはそれを取り込む派生先。値を変えたいときは SPICA 側を直し、ここでは `npm update @spst-tm/spica` で取り込む。

## 取り込み方
- `package.json` の `@spst-tm/spica`（`github:spst-tm/design-system`）から `tokens` を読み、`src/theme/` で React Native 用に変換している。`src/theme/` に hex や px を直書きしない。
- Web の書体は SPICA の指定どおり CSS で読む（`src/app/+html.tsx`）。iOS は Gen Interface JP の TTF を同梱（`assets/fonts/`）。

| SPICA | アプリ（`src/theme/`） |
| --- | --- |
| `color.dark.*`（kebab-case） | `colors.*`（camelCase。例: `bg-100` → `bg100`、`fg-muted` → `fgMuted`） |
| `spacing.space-N` | `Space.sN` |
| `radius.radius-*` | `Radius.xs / sm / md / lg / xl / full` |
| `size.*` | `Size.controlMd / targetMin / iconMd …` |
| `motion.*` | `Motion.duration.*`、`Motion.easing.*`（Reanimated の `Easing.bezier` に渡す） |
| `typography.*` | `Text` の `variant`（`display` `headline` `title` `heading` `body` `bodySm` `label` `caption` `code` `meta`） |

## このアプリ固有の意味の別名
SPICA の意味トークンに、株のための名前を付けているだけ（値は SPICA）。

| 別名 | SPICA | 意味 |
| --- | --- | --- |
| `gain` / `gainWash` | `success` | 上昇 |
| `loss` / `lossWash` | `danger` | 下落 |
| `dipReached` / `dipReachedWash` | `primary` | 押し目に到達（買い場）。いちばん大事な知らせなので主役の色 |
| `dipNear` / `dipNearWash` | `warning` | 押し目に接近（3% 以内） |

## SPICA のルール（このアプリでの守り方）
- **ダーク専用。** `DefaultAppearance = 'dark'`、Web は `data-theme="dark"`。
- **primary の塗りは 1 画面に 1 つ。** ウォッチ画面では「銘柄を追加」だけ。ほかの丸ボタンは `fillStrong`。
- **文字のグレーは 2 段まで**（`fg` → `fgMuted`）。
- **線と面は半透明**（`line` `fillSubtle` `fillStrong`）。一覧は `surface` の角丸カード（`.sp-ios-group`）。
- **書体は Gen Interface JP の 400 / 700 / 800 だけ。** 500・600 を指定しても 700 になる。大きな見出し（display・headline）は Display。等幅は Geist Mono。12px 未満は使わない（タブバーのラベルだけ SPICA の `.sp-tabbar` に合わせて 10px）。
- **数字は等幅**（`tabular-nums`）。価格は `.sp-price-tag`、変化率は `.sp-change`、折れ線は `.sp-sparkline`（64×24、線 1.5）に合わせる。
- **アイコンは Lucide、線 1.5。** アイコンだけのボタンには `label`（読み上げ用）を必ず付ける。iOS の OS 標準タブバーだけは SF Symbols しか使えないので、Lucide に近い形を選んでいる。
- **浮く層はガラス。** Web のタブバーは `glass` ＋ `glass-blur`。画面の上部には環境光（`.sp-ambient`）を敷く。
- **Glow と表現色（spark-*）は UI の状態に使わない。** Glow は AI と達成の瞬間だけ。
- **文言はやさしく短く。** 「さがす」「まだ」「設定ずみ」など。ボタンは結果を言う。

## コンポーネント（`src/components/`）
| 名前 | SPICA の元 |
| --- | --- |
| `Text` | `.text-*`。書体・太さ・色をトークンから決める。アプリの文字はすべてこれを通す |
| `Icon` | `.sp-icon`（Lucide） |
| `Screen` | `.sp-ios-nav`（44pt、中央に見出し）＋ `.sp-ambient` |
| `IconButton` | `.sp-button--ghost --icon` |
| `QuickActions` | `.sp-actions-row` / `.sp-action`（52 の丸） |
| `SearchField` | `.sp-search` |
| `Chips` | `.sp-chips` / `.sp-chip`（選択中は inverse） |
| `ListSection` / `ListRow` | `.sp-ios-group` / `.sp-list__item` |
| `InstrumentRow` | ウォレット画面の行（アバター / 名前・状態 / スパークライン / 価格・変化率） |
| `InstrumentAvatar` | `.sp-avatar`（押し目到達は primary、接近は warning のリング） |
| `Sparkline` | `.sp-sparkline` |
| `ChangeText` | `.sp-change` |
| `PricePill` | 価格を目立たせたい所だけ（淡い地＋枠） |
| `EmptyState` | `.sp-empty` |
| `Ambient` | `.sp-ambient` |

## 旧名について
PR #7 の初版で使っていた名前（`bg` `bgElevated` `accent` `fgSubtle`、文字の `title1` `subheadline` `footnote` など）は、SPICA の値に付け替えて残してある（`@deprecated`）。新しいコードでは SPICA の名前を使う。
**注意:** `variant="headline"` は SPICA の 36px の見出しになった。行の見出しには `heading`（18px）か `label`（14px 太字）を使う。

色と文字の見本は SPICA 側（spst-tm/design-system）で確認する。アプリの設定画面には置かない。
