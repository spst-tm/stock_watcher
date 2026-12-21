This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Design system: SPICA

このアプリの見た目と文言は SPICA（https://github.com/spst-tm/design-system）に従う。SPICA がマスターで、このアプリは派生先。詳細は `docs/design-tokens.md`。

- 色・余白・角丸・時間は `src/theme/`（SPICA の tokens から作る）だけを使う。hex や px を直書きしない（1px の線は例外）。
- 色は意味トークン（`bg100` `surface` `fg` `fgMuted` `line` `lineStrong` `primary` `danger` `success` `warning` と各 `*Wash`、`fillSubtle` `fillStrong`）か、株の別名（`gain` `loss` `dipReached` `dipNear`）。
- `primary` の塗りは 1 画面に 1 つ。文字のグレーは `fg` と `fgMuted` の 2 段まで。
- 文字は `Text` の `variant`（`display` `headline` `title` `heading` `body` `bodySm` `label` `caption` `code` `meta`）。太さは 400 / 700 / 800 だけ。数字は `tabular`。
- アイコンは Lucide（`lucide-react-native`、strokeWidth 1.5）。アイコンだけのボタンには読み上げ用のラベル。
- アプリはダーク専用。Glow と表現色は UI の状態に使わない。
- 文言はやさしく短く。ボタンは結果を言う。取り消せる操作は確認せず「元に戻す」を出す。
