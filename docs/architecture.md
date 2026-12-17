# コードの構成

設定の保存から、レコードの取得・表示までに関わるファイルです。

| ファイル                                   | 役割                                                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `wxt.config.ts`                            | Chrome 拡張機能の設定と権限                                                                                |
| `src/entrypoints/background.ts`            | 初回設定画面の表示、ツールバーとサイドパネルの連携、右クリックメニュー                                     |
| `src/entrypoints/options/`                 | アプリ URL への接続の確認と、接続設定の保存を行う設定画面                                                  |
| `src/entrypoints/sidepanel/`               | To Do 一覧の表示とステータスの更新                                                                         |
| `src/entrypoints/request-token.content.ts` | サイドパネルの iframe で開いた Kintone の画面から、CSRF トークンを渡すコンテンツスクリプト                 |
| `src/lib/kintone/api.ts`                   | フィールドコード、To Do とプロセス管理の設定の取得、ステータスの更新、ステータスごとのグループ分け         |
| `src/lib/kintone/client.ts`                | `@kintone/rest-api-client` のクライアントの作成（`createClient`）、タイムアウトとエラーの変換（`request`） |
| `src/lib/kintone/request-token.ts`         | 書き込みに必要な CSRF トークンの取得（`provideRequestToken`）                                              |
| `src/lib/kintone/types.ts`                 | To Do アプリのレコードの型（`TodoAppRecord`）                                                              |
| `src/lib/connection.ts`                    | 接続設定の型とアプリ URL の検証                                                                            |
| `src/assets/icon.svg`                      | 拡張機能のアイコン。ビルド時に各サイズの PNG を生成                                                        |
| `vitest.config.ts`                         | テストの設定。`tsconfig.test.json` で `.wxt/` なしでも変換できるようにする                                 |

開発時の方針は [コーディング規約](coding-guidelines.md)、採用した設計とその理由は [ADR](adr/) にまとめています。

## 参考資料

- [WXT のエントリーポイント](https://wxt.dev/guide/essentials/entrypoints)
- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
- [Chrome Context Menus API](https://developer.chrome.com/docs/extensions/reference/api/contextMenus)
- [WXT Auto Icons](https://wxt.dev/auto-icons)
- [@kintone/rest-api-client](https://github.com/kintone/js-sdk/tree/main/packages/rest-api-client)
- [Kintone REST API「複数のレコードを取得する」](https://cybozu.dev/ja/kintone/docs/rest-api/records/get-records/)
- [Kintone REST API「プロセス管理の設定を取得する」](https://cybozu.dev/ja/kintone/docs/rest-api/apps/settings/get-process-management-settings/)
- [Kintone REST API「1件のレコードのステータスを更新する」](https://cybozu.dev/ja/kintone/docs/rest-api/records/update-status/)
- [Kintone JavaScript API「CSRFトークンを取得する」](https://cybozu.dev/ja/kintone/docs/js-api/api/get-csrf-token/)
- [Chrome Declarative Net Request API](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)
- [Kintone REST API「認証」](https://cybozu.dev/ja/kintone/docs/rest-api/overview/authentication/)
