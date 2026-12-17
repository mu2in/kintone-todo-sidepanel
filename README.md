# kintone-todo-sidepanel

Kintone の「[To Do](https://kintone-sol.cybozu.co.jp/apps/007-todo.html)」アプリを
Chrome のサイドパネルから確認できる拡張機能のサンプルです。

> [!NOTE]
> 個人が作成した非公式のサンプルです。サイボウズ株式会社が提供・サポートするものではありません。

- レコード番号の降順で最新 100 件まで取得し、ステータスごとに分けて表示します。
- ステータスは、アプリのプロセス管理で設定した順に並びます。見出しをクリックすると開閉できます。
- 設定で許可すると、カードのボタンからステータスを更新できます。
- To Do 名をクリックすると、Kintone のレコード詳細が別タブで開きます。
- ページやツールバーのアイコンの右クリックメニューから、サイドパネルや Kintone の画面を開けます。

![サイドパネルに To Do をステータスごとに表示した画面](docs/images/screenshot.png)

## 動作環境

- Google Chrome 123 以上
- Kintone（`*.cybozu.com`）の通常スペースにあるアプリ
- ビルドに使う Node.js と pnpm（バージョンは「[開発環境のセットアップ](#開発環境のセットアップ)」を参照）
- 開発に使う OS は Windows・macOS・Linux（x64・arm64）

## 試し方

1. [To Doアプリ](https://kintone-sol.cybozu.co.jp/apps/007-todo.html) を追加します。  
   サンプルアプリには、表のフィールドとプロセス管理のステータスが最初から設定されています。  
   既存のアプリを使う場合は、表のフィールドコードに合わせてプロセス管理を有効にするか、後述のとおりソースの `fields` を変更します。
2. このリポジトリをクローンし、ルートで `pnpm install` と `pnpm build` を実行して
   `dist/chrome-mv3` を作成します。  
   Node.js と pnpm の用意は「[開発環境のセットアップ](#開発環境のセットアップ)」を参照してください。
3. Chrome で `chrome://extensions` を開き、「デベロッパー モード」を有効にします。  
   「パッケージ化されていない拡張機能を読み込む」を押して、`dist/chrome-mv3` フォルダを選びます。
4. 初回インストール時に設定画面が開きます。後から開いて接続先などを変更するときは、拡張機能のアイコンを右クリックして「オプション」を選びます。  
   同じ Chrome で Kintone にログインした状態で、  
   アプリ URL（例 `https://example.cybozu.com/k/123/`）を入力し、「保存」を押します。  
   保存する前に、ログイン中のアカウントでアプリのレコードを取得でき、表のフィールドがあるかを確認します。
5. Chrome の拡張機能メニューから「Kintone To Do サイドパネル」をクリックすると一覧が開きます。
6. ページを右クリックして「サイドパネルで To Do を開く」を選んでも一覧が開きます。  
   拡張機能のアイコンを右クリックすると、「Kintone で To Do 一覧を開く」「Kintone で To Do を追加する」から Kintone の画面を開けます。

- To Do は、この Chrome でログインしている Kintone のアカウントで取得します（セッション認証）。  
  Kintone の画面で閲覧できるレコードだけが表示されます。  
  ログインが切れた場合は、ログインしてから「再取得」を押します。
- 拡張機能には認証情報を保存しません。  
  Chrome プロファイル内の拡張機能用ストレージ（`chrome.storage.local`）に保存するのは、アプリ URL と、ステータスの更新を許可するかだけです。
- 拡張機能は、HTTPS の `*.cybozu.com` に対するサイトアクセス権限を宣言しています。
- 初期設定では、Kintone のデータを読み取るだけで、書き込みません。
- 通常スペースにあるアプリに対応しています。ゲストスペースのアプリには対応していません。

## To Do アプリのフィールド

拡張機能はレコードの全フィールドを読み取り、下表のフィールドをサイドパネルに表示します。  
アプリのフィールドの型は `src/lib/kintone/types.ts` の `TodoAppRecord` にまとめています。

| 画面表示   | フィールドコード | フィールドの種類 |
| ---------- | ---------------- | ---------------- |
| ToDo名     | `To_Do`          | 文字列（1行）    |
| ステータス | `ステータス`     | ステータス       |
| 優先度     | `Priority`       | ドロップダウン   |
| 締切日     | `Duedate`        | 日付             |
| 担当者     | `Assignees`      | ユーザー選択     |

- フィールドコードや種類が異なるアプリに流用するときは、  
  `src/lib/kintone/api.ts` 冒頭の `fields`・`fieldTypes` と `TodoAppRecord` を変更します。

## ステータスの更新

設定画面で「サイドパネルからステータスを更新できるようにする」にチェックを入れて保存すると、  
カードに、今のステータスで使えるアクションのボタンが表示されます。

- 更新は、ログインしている利用者の操作として Kintone に記録されます。  
  アプリの設定によっては、作業者の変更や通知も行われます。
- ボタンを押すと、更新に必要なトークンを取得するため、アプリの画面を見えない形で読み込みます。
- アクションを実行できない利用者がボタンを押した場合や、ほかの人が先に更新していた場合は、エラーを表示します。
- 次の作業者を選ぶ必要があるアクションと、同じステータスに同じ名前で複数あるアクションは、ボタンを表示しません。  
  Kintone の画面で実行してください。
- アクション名を言語ごとに設定しているアプリでは、更新に失敗することがあります。

## レコードの追加と編集

- レコードの追加や編集は Kintone の画面で行います。  
  サイドパネルの「追加」でレコードの追加画面が開きます。  
  追加や編集の後は「再取得」で表示を更新します。

## 開発環境のセットアップ

### 必要なツール

Node.js と pnpm は、`package.json` の `devEngines` に指定したバージョンを使います。  
[mise](https://mise.jdx.dev/) を使うと、このバージョンをそのままインストールできます。

1. mise をインストールします。

   **macOS:**

   ```bash
   brew install mise
   ```

   **Windows:**

   ```powershell
   winget install jdx.mise
   ```

2. リポジトリをクローンし、Node.js・pnpm と依存パッケージをインストールします。

   ```bash
   git clone https://github.com/mu2in/kintone-todo-sidepanel.git
   cd kintone-todo-sidepanel
   mise install
   pnpm install
   ```

   初回に信頼の確認を求められた場合は、`.mise.toml` を確認してから `mise trust` を実行します。

- mise は `.mise.toml` の `idiomatic_version_file_enable_tools` により、  
  `devEngines.runtime` から Node.js、`devEngines.packageManager` から pnpm のバージョンを読み取ります。
- mise を使わない場合は、同じバージョンの Node.js と pnpm を用意してください。  
  バージョンが異なると、pnpm が警告を表示します。
- 依存パッケージは、`pnpm-workspace.yaml` の `minimumReleaseAge` により、公開から 7 日を過ぎた版だけをインストールします。

### VS Code

推奨拡張機能の [Oxc](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode)
をインストールしてください。  
`.vscode/settings.json` により、保存時に Oxfmt で整形し、Oxlint で自動修正します。

WXT の型定義（`.wxt/`）は、`pnpm dev`・`pnpm build`・`pnpm check:code` の実行時に生成されます。  
クローン直後にエディターで型エラーが出る場合は、どれかを一度実行してください。

## 開発

```bash
pnpm dev
```

WXT の開発サーバーと Chrome を起動し、拡張機能を読み込みます。  
ソースを変更すると、再ビルドして拡張機能を再読み込みします。

- 起動ごとに一時的な Chrome プロファイルを使うため、普段の Chrome のログイン状態や拡張機能の設定は引き継ぎません。  
  起動した Chrome で Kintone にログインしてから、設定画面の「保存」やサイドパネルの「再取得」を押してください。
- 開発版のアイコンには、本番用と区別するための印が付きます。

### 起動時の設定

必要に応じて [.env.local.example](.env.local.example) を `.env.local` にコピーし、次を指定します。

| 変数              | 内容                                               |
| ----------------- | -------------------------------------------------- |
| `WXT_DEV_APP_URL` | 接続設定が未保存の場合に使う開発用のアプリ URL     |
| `CHROME_BINARY`   | 既定以外の Chrome を使う場合の、実行ファイルのパス |

- `WXT_DEV_APP_URL` を指定すると、設定画面で保存しなくてもサイドパネルが To Do を取得します。  
  保存済みの接続設定がある場合は、そちらが優先されます。

## コード品質・テスト

```bash
pnpm check:code
pnpm test
```

- `pnpm check:code` は、TypeScript の型チェック、Oxlint、Oxfmt、Knip（未使用のコードや依存パッケージの検査）をまとめて実行します。
- `pnpm check:code` が整形で失敗した場合は、`pnpm format:fix` で直します。
- `pnpm test` は、Vitest で `src/lib/` の単体テストを Node.js 上で実行します。`.wxt/` がなくても実行できます。

### 依存パッケージを確認する

| コマンド                | 内容                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `pnpm check:deps`       | 非推奨の依存パッケージや、Node.js のバージョンに合わない依存パッケージがあると失敗する |
| `pnpm check:update`     | 依存パッケージの更新候補のうち、`minimumReleaseAge` の待機期間を過ぎた版を表示する     |
| `pnpm check:update:all` | 公開から 7 日未満の版も含めて、更新候補を表示する                                      |

## ビルド

```bash
pnpm build
```

本番用のビルドを `dist/chrome-mv3` に出力します。  
「[試し方](#試し方)」の手順でこのフォルダを読み込むと、普段使っている Chrome で試せます。  
`pnpm dev` と違ってソースの変更を監視しないので、変更を反映するには再度ビルドし、  
`chrome://extensions` で拡張機能を再読み込みします。

配布用の ZIP を作成する場合は、次を実行します。

```bash
pnpm zip
```

本番用のビルドも合わせて行い、`dist/kintone-todo-sidepanel-<version>-chrome.zip` に出力します。

## AI エージェントで改良する場合

- `AGENTS.md` に、エージェント向けの作業方針と検証コマンドをまとめています。  
  Claude Code は `.claude/CLAUDE.md` から読み込みます。
- `.mcp.json` で、Kintone の開発者向けドキュメントを検索する
  Kintone Documentation MCP Server（`kintone-documentation`）を設定しています。  
  Kintone の環境への接続や認証情報は不要です。

## コードの構成

ファイルの役割は [docs/architecture.md](docs/architecture.md)、  
開発時の方針は [コーディング規約](docs/coding-guidelines.md) にまとめています。

## ライセンス

[MIT License](LICENSE) です。改良や再配布は自由に行えます。

## 商標

Kintone はサイボウズ株式会社の登録商標です。
