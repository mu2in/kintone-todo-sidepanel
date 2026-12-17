# ADR-0001: WXT と React で Chrome のサイドパネル拡張機能を作る

- Status: Accepted
- Date: 2026-12-14

## Context

Kintone の To Do を、別のページで作業しながら確認できるようにしたい。  
このリポジトリは、読者がクローンして試し、自分の環境に合わせて改良することを想定した公開用のサンプルである。  
そのため、拡張機能の雛形よりも、設定の保存から表示までの処理を追いやすいことを優先する。

## Decision

- Chrome の Side Panel API を使い、ツールバーのボタンや右クリックメニューからサイドパネルを開く。
- 対象ブラウザーは Chrome（Manifest V3）だけにする。
- ビルドには WXT を使い、画面は TypeScript・React・CSS で書く。CSS-in-JS などの追加の仕組みは使わない。
- 拡張機能はストアでは公開せず、ソースコードとして公開する。利用者は各自でビルドし、Chrome に読み込む。
- 検査には Oxlint・Oxfmt・Knip・Vitest を使い、`pnpm check:code`・`pnpm test`・`pnpm build` で確認する。

## Consequences

- マニフェスト、アイコンの生成、開発用 Chrome の起動を WXT に任せられ、リポジトリには画面と処理のコードだけが残る。
- 画面ごとのエントリーポイント（`background.ts`・`options/`・`sidepanel/`）から処理を追える。
- Firefox などほかのブラウザーで使うには、サイドバーの API の違いに合わせた変更が必要になる。
- ストアの審査や更新の配布は不要になる。代わりに、利用者は Node.js と pnpm を用意してビルドする。

## Alternatives considered

- ポップアップに表示する
  - ページを操作すると閉じるため、作業しながら確認する用途に合わない。
- WXT を使わず、マニフェストとビルドを自分で構成する
  - サンプルの本題ではない設定が増える。
- Chrome ウェブストアで公開する
  - 審査と更新の運用が必要になる。読者が改良して使うサンプルには合わない。

## Implementation references

- `wxt.config.ts`
- `src/entrypoints/background.ts`
- `src/entrypoints/sidepanel/`
