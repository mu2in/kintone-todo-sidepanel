# コーディング規約

## ファイルの役割

- `src/entrypoints/background.ts` に、初回インストール時に設定画面を開く処理と、  
  ツールバーのボタンからサイドパネルを開く設定、ツールバーのアイコンの右クリックメニューを置く。  
  メニューから開く URL は保存済みのアプリ URL から組み立てる。
- `src/entrypoints/options/` に接続設定の入力と保存を置く。  
  保存する前に、ログイン中のセッションでレコードを 1 件取得し、`fields` のフィールドがあるかを確認する。  
  kintone へのホスト権限は `wxt.config.ts` で宣言する。
- kintone REST API は公式の `@kintone/rest-api-client` で呼び出す。  
  クライアントは設定画面とサイドパネルで、`src/lib/kintone/client.ts` の  
  `createClient` にアプリ URL のドメインを渡して作り、  
  `src/lib/kintone/api.ts` の関数に渡す。  
  書き込む前には `src/lib/kintone/request-token.ts` の  
  `provideRequestToken` で CSRF トークンを用意し、その後にクライアントを作る。  
  API の呼び出しは `client.ts` の `request` で包み、タイムアウトとエラーの変換を適用する。
- `src/lib/kintone/api.ts` に、サイドパネルに表示するフィールドコード（`fields`）とレコードの取得処理を置く。  
  レコードは全フィールドを取得する。表示するフィールドを変えるときは、`fields` と README のフィールド表を確認する。
- `src/lib/kintone/types.ts` に To Do アプリのレコードの型（`TodoAppRecord`）を置く。  
  フィールドの型は `@kintone/rest-api-client` の `KintoneRecordField` を使う。  
  アプリにフィールドを追加したら `TodoAppRecord` にも足す。
- `src/entrypoints/sidepanel/` に一覧表示を置く。  
  ステータスごとのグループ分けは `src/lib/kintone/api.ts` の `groupByStatus` で行い、  
  並び順は `fetchProcessManagement` で取得したプロセス管理のステータスの順番（`index`）に合わせる。  
  開閉は `<details>` 要素に任せる。
- `src/entrypoints/request-token.content.ts` は kintone の画面で動くので、  
  CSRF トークンをサイドパネルに渡す処理だけを置く。  
  サイドパネルが開いた iframe 以外では何もしないようにする。
- アイコンは `src/assets/icon.svg` を編集する。  
  PNG は `@wxt-dev/auto-icons` がビルド時に生成するため、リポジトリには置かない。

## REST API と画面表示

- 認証は Chrome でログイン中の kintone のセッションで行い、拡張機能には認証情報を保存しない。  
  kintone のエラーと通信エラーは、`client.ts` の `request` で  
  表示用のメッセージを持つ `KintoneRequestError` に変える。  
  画面では `KintoneRequestError` のメッセージだけをそのまま表示し、それ以外のエラーは既定のメッセージにする。
- kintone への書き込みは、設定画面で許可した場合だけ行う。  
  CSRF トークンは保存せず、ログにも出力しない。
- レコードの値は JSX のテキストとして表示する。  
  レコード詳細へのリンクは検証済みのアプリ URL とレコード ID から組み立てる。
- 画面には取得中、取得結果が空、取得に失敗した場合の状態を表示する。  
  レコードの内容はエラーログへ出力しない。

## 検証

- Oxlint は `@cybozu/oxlint-config` の React・TypeScript プリセットを継承し、型情報を使って検査する。
- `src/lib/` の処理は、隣に置いた `*.test.ts` で Vitest のテストを書く。  
  kintone API を呼ぶ処理は、使うメソッドだけを差し替えたクライアントを渡して確認し、ダミーの URL とデータを使う。
- コードの変更後は `pnpm check:code`、`pnpm test`、`pnpm build` を実行する。
- 取得や表示を変更した場合は、生成された拡張機能を Chrome に読み込み、カード表示、空の一覧、取得失敗を確認する。  
  サンプルデータにはダミーの接続情報とレコードを使う。
