# エージェント向けガイド

このリポジトリは、kintone の To Do アプリを Chrome のサイドパネルに表示する拡張機能の公開用サンプルである。  
WXT と TypeScript を使い、画面は React と CSS で構成する。  
作業するエージェントは、変更前に関連するドキュメントとコーディング規約を確認する。

## 基本原則

- ユーザーとのコミュニケーション、ドキュメント、コミットメッセージは日本語で書く。  
  コマンド名・識別子・既存の技術用語は原表記を使う。
- 読者がクローンして試し、改良することを想定したサンプルとして、設定の保存からレコードの取得・描画までを追いやすく保つ。  
  共通化や依存パッケージの追加は必要な範囲に留める。
- 認証は Chrome でログイン中の kintone のセッションで行い、拡張機能には認証情報を保存しない。
- ソース、README、テスト、配布 ZIP では、`https://example.cybozu.com` などのダミーの URL・ID・氏名を使う。  
  実在する kintone の環境の URL、アプリ ID、利用者の氏名やログイン名、認証情報を書かない。
- `.env.local` には開発用のアプリ URL を指定できるが、内容をコミットや出力に含めない。
- ファイルを削除する場合は、対象、変更内容、影響範囲を事前に説明し、ユーザーの承認を得る。
- エラーを回避するために Oxlint、Oxfmt、Knip、TypeScript の設定を弱めない。
- 改善案を提示する際は、効果が未計測、利用頻度が低い、または複雑性に対して効果が小さい案を
  実施推奨案へ混ぜず、「将来候補」などの別枠へまとめて過剰実装になり得ることを明記する。

## ドキュメント

- `README.md`: 概要、動作環境、試し方、To Do アプリのフィールド、セットアップ、開発・検証・ビルドのコマンド
- `docs/architecture.md`: ファイルごとの役割と参考資料
- `docs/coding-guidelines.md`: コーディング規約
- `docs/adr/`: 設計判断とその背景

表示するフィールドや操作など、利用者から見える振る舞いを変更した場合は `README.md` も更新する。  
ファイルを追加・移動した場合は `docs/architecture.md` の表を更新する。  
新しい設計判断を導入する場合は、既存の ADR との整合性を確認し、必要なら `docs/adr/` へ記録する。

## コードの配置

- `src/entrypoints/background.ts`
  - 初回の設定画面表示、ツールバーとサイドパネルの連携、右クリックメニュー
- `src/entrypoints/options/`
  - アプリ URL の接続確認と、接続設定の保存を行う設定画面
- `src/entrypoints/sidepanel/`
  - To Do 一覧の表示とステータスの更新
- `src/entrypoints/request-token.content.ts`
  - サイドパネルの iframe で開いた kintone の画面から、CSRF トークンを渡すコンテンツスクリプト
- `src/lib/connection.ts`
  - 接続設定の型とアプリ URL の検証
- `src/lib/kintone/client.ts`
  - 公式の `@kintone/rest-api-client` をログイン中のセッションで使うクライアントの作成、タイムアウトとエラーの変換
- `src/lib/kintone/api.ts`
  - 表示するフィールドコード（`fields`）、To Do とプロセス管理の設定の取得、ステータスの更新、ステータスごとのグループ分け
- `src/lib/kintone/request-token.ts`
  - 書き込みに必要な CSRF トークンの取得
- `src/lib/kintone/types.ts`
  - To Do アプリのレコードの型
- `src/assets/icon.svg`
  - アイコンの元画像。PNG はビルド時に生成する
- `src/public/`
  - その他の静的ファイル（必要な場合）

表示するフィールドは `src/lib/kintone/api.ts` の `fields`・`fieldTypes` と `README.md` のフィールド表を合わせて変更する。

## 開発環境

Node.js と pnpm のバージョンは `package.json` の `devEngines` を正とする。  
mise は `.mise.toml` の `idiomatic_version_file_enable_tools` を通じて同じ値を読み取る。  
コマンドは mise が有効なシェルで実行するか、`mise exec --` を付けて実行する。`npx` は使わず `pnpm exec` を使う。  
依存パッケージは exact で追加し、`pnpm-workspace.yaml` の供給網保護設定を維持する。  
依存パッケージを更新するときは、更新元から更新先までの公式リリースノートや CHANGELOG を確認し、
破壊的変更、修正、新機能がこのプロジェクトへ与える影響を調べる。  
作業報告には参照元と、採用を提案する機能があれば具体的な利用箇所・効果を記す。  
該当する機能がなければ、その旨を簡潔に伝える。

## 検証

変更内容に応じて、最低限次を実行する。

```bash
pnpm check:code
pnpm test
pnpm build
```

`pnpm check:code` は型チェック、Oxlint、Oxfmt の整形確認、  
Knip の未使用コード・依存パッケージ・循環参照の検出をまとめて実行する。  
整形が必要な場合は `pnpm format:fix` を実行する。  
`src/lib/` の処理を変更した場合は、隣の `*.test.ts` も更新する。  
取得や表示を変更した場合は、`dist/chrome-mv3/` を Chrome に読み込み、  
一覧の表示、空の一覧、取得失敗を確認するよう作業報告で伝える。  
ステータスの更新を変更した場合は、テスト用のレコードで更新の成功と失敗も確認するよう伝える。  
配布用 ZIP は `pnpm zip` で `dist/kintone-todo-sidepanel-<version>-chrome.zip` に生成する。

## Git 運用

- ユーザーから明示的に依頼された場合に限り、コミットを作成する。
- 「コミットしたい」「コミット単位で進める」「1 点ずつコミット」は、
  コミット実行許可ではなく、変更を分割する指示として扱う。
- コミットを依頼されていない場合でも、作業完了時に変更がコミット可能なまとまりなら、
  目的ごとのコミットメッセージを提案する。
- コミットメッセージは Conventional Commits に従い、日本語で記述し、1 行目を 50 文字以内にする。  
  例: `docs: README のセットアップ手順を更新`
- 目的の異なる変更は別々のコミットに分ける。
- コミット前に `pnpm check:code`、`pnpm test`、`pnpm build` が成功することを確認する。
