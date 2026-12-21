# ウィジェット（iPhone のホーム画面と Mac）

ウォッチ中の銘柄を、押し目の近い順にウィジェットで見られるようにする。
iPhone のウィジェットは、同じ Apple ID でサインインした Mac（macOS 14 以降）のデスクトップと通知センターにも置ける。Mac 用のアプリは作らない。

## しくみ

```
アプリ（ウォッチ画面）
  └ useWidgetSync → buildWidgetSnapshot（src/lib/widget/snapshot.ts）
      └ App Group「group.com.spsttm.stockwatcher」の UserDefaults に JSON を置き、ウィジェットを描き直させる
ウィジェット（targets/widget, SwiftUI + WidgetKit）
  └ その JSON を読んで描くだけ。自分では株価を取りに行かない
```

- 中身が変わるのは、アプリでウォッチ画面を開いて株価を読み終えたとき。日本株は引け後の日足なので、1日1回開けば足りる。
- 価格・率の文字はアプリ側で整形して渡す（アプリと同じ見た目にするため）。JSON の形を変えたら `WidgetSnapshotVersion` と `targets/widget/Snapshot.swift` を一緒に直す。
- 色・余白・文字は SPICA の `SpicaTokens.swift` を使う。`npm install` のときに `scripts/copy-spica-swift.mjs` が `targets/widget/` に写す（git には入れない）。
- 大きさは小・中・大。小は「買い場の近くにある銘柄の数」と、いちばん近い1銘柄。中は3行、大は6行。行を押すとその銘柄の画面を開く。

## 動かすのに必要なもの

- **Expo Go では動かない。** Xcode でビルドしたアプリ（開発ビルド）を iPhone に入れる。
- **Apple Developer Program（有料）のチーム。** App Group は無料の個人チームでは使えない。
- Mac に出すには: iPhone が iOS 17 以降、Mac が macOS 14 以降、同じ Apple ID。Mac では iPhone が近くか同じ Wi-Fi にあるときに中身が更新される。

## ビルドの手順（Mac）

```sh
npm install
npx expo prebuild -p ios --clean
open ios/StockWatcher.xcworkspace
```

1. Xcode で `StockWatcher` と `WatchWidget` の両方のターゲットの Signing & Capabilities で、自分のチームを選ぶ（App Group `group.com.spsttm.stockwatcher` が両方に付いていること）。
2. iPhone をつないで Run。アプリを開いてウォッチ画面を一度表示する。
3. iPhone のホーム画面を長押し →「編集」→「ウィジェットを追加」→「Stock Watcher」。
4. Mac: デスクトップを右クリック →「ウィジェットを編集」→ 左の一覧で iPhone のアプリから「Stock Watcher」を選ぶ（システム設定 →「デスクトップと Dock」→「iPhone ウィジェットを使用」がオンであること）。

## これから

- ログインと Supabase 同期ができたら、ウィジェットが自分で最新の株価を取りに行けるようにする（アプリを開かなくても更新される）。
