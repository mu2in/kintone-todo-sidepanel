import type { KintoneRecordField } from '@kintone/rest-api-client';

// To Do アプリのレコード。
// キーはフィールドコード（ステータス・作業者・カテゴリーはフィールド名）。
// フィールドの型は、REST API の応答の形で @kintone/rest-api-client に定義されている。
// See: https://cybozu.dev/ja/kintone/docs/overview/field-types/
export type TodoAppRecord = {
  $id: KintoneRecordField.ID;
  $revision: KintoneRecordField.Revision;
  レコード番号: KintoneRecordField.RecordNumber;
  To_Do: KintoneRecordField.SingleLineText; // ToDo名
  ステータス: KintoneRecordField.Status;
  作業者: KintoneRecordField.StatusAssignee;
  Priority: KintoneRecordField.Dropdown; // 優先度
  Assignees: KintoneRecordField.UserSelect; // 担当者
  From: KintoneRecordField.Date; // 開始日
  To: KintoneRecordField.Date; // 終了日
  Duedate: KintoneRecordField.Date; // 締切日
  Details: KintoneRecordField.MultiLineText; // 詳細内容
  Attachments: KintoneRecordField.File; // 添付ファイル
  カテゴリー: KintoneRecordField.Category;
  作成者: KintoneRecordField.Creator;
  作成日時: KintoneRecordField.CreatedTime;
  更新者: KintoneRecordField.Modifier;
  更新日時: KintoneRecordField.UpdatedTime;
};
