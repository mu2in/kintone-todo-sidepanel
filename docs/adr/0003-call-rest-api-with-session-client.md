# ADR-0003: kintone REST API を、公式クライアントのセッション認証で呼び出す

- Status: Accepted
- Date: 2026-12-14

## Context

読者は、このサンプルをもとに、表示するデータや呼び出す API を増やしていくことが想定される。  
API を呼ぶ関数ごとに、URL の組み立て、セッション認証のヘッダー、エラー処理を書くと、同じ処理が増えていく。

公式の `@kintone/rest-api-client` には、別のオリジンへ Cookie を送る指定（`withCredentials`）がない。  
ただし、拡張機能のページから `host_permissions` で許可したオリジンを呼ぶ場合は、この指定がなくても Cookie が送られ、  
ログイン中のセッション（[ADR-0002](0002-read-todo-app-with-login-session.md)）を使える。

## Decision

- REST API は `@kintone/rest-api-client` で呼び出す。`auth` を指定せず、セッション認証にする。
- クライアントは `src/lib/kintone/client.ts` の `createClient` で作る。  
  セッションは kintone のドメインごとなので、クライアントもドメイン（origin）ごとに作り、アプリ ID は各メソッドの引数で渡す。
- API の呼び出しは、同じファイルの `request` で包む。  
  `request` は、15 秒のタイムアウトと、kintone のエラーと通信エラーを表示用のメッセージに変える処理だけを受け持つ。
- クエリやステータスの並び順など To Do アプリに固有の処理は `src/lib/kintone/api.ts` に置き、クライアントを引数で受け取る。
- レコードの型は、公式クライアントの `KintoneRecordField` を組み合わせて `src/lib/kintone/types.ts` に書く。

## Consequences

- 読み取りの API は、公式ドキュメントのとおりにメソッドを呼ぶだけで増やせる。応答の型も公式のものを使える。
- セッション認証の Cookie が送られるのは、`host_permissions` で許可したオリジンだけになる。  
  サイドパネルは、サイトアクセスが許可されているかを取得の前に確認する。
- 書き込みの API には CSRF トークンが必要で、  
  用意しないと送信する前に失敗する（[ADR-0005](0005-update-status-with-csrf-token.md)）。  
  URL が 4096 文字を超える取得も、公式クライアントが POST に切り替えるため同じトークンが必要になる。
- 公式クライアントには取得の中止（`AbortSignal`）を指定できない。  
  タイムアウトや再取得の後も前の通信は続くが、その結果は画面に反映しない。
- 実行時の依存として `axios` などのパッケージが加わり、ビルドした拡張機能の JavaScript が約 180 KB 大きくなる。
- 公式クライアントは、Node.js ではセッション認証に対応していない。  
  テストでは、エラーの変換を `client.test.ts`、To Do アプリに固有の処理を、  
  メソッドを差し替えたクライアントで `api.test.ts` で確認する。  
  Cookie が送られることは、Chrome に読み込んで確認する。

## Alternatives considered

- `fetch` を使う独自のクライアントを書く
  - 実行時の依存パッケージが増えず、取得の中止も指定できる。
  - API を増やすたびに、メソッドと応答の型を書き足すことになる。
- `api.ts` の関数から `fetch` を直接呼ぶ
  - コードは小さく済むが、API を増やすたびに認証とエラー処理を書き写すことになる。
- `@kintone/dts-gen` でレコードの型を生成する
  - 出力はカスタマイズ JavaScript 用の型で、REST API の応答（空の日付やドロップダウンが `null`）と合わない。
  - ステータスなどのフィールドが生成されない。

## Implementation references

- `src/lib/kintone/client.ts`
- `src/lib/kintone/api.ts`
- `src/lib/kintone/types.ts`
- `src/entrypoints/options/main.tsx`
- `src/entrypoints/sidepanel/main.tsx`
