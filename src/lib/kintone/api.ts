import type { KintoneRestAPIClient } from '@kintone/rest-api-client';
import { request } from './client';
import type { TodoAppRecord } from './types';

// サイドパネルに表示する、To Do アプリのフィールドコード。
export const fields = {
  title: 'To_Do',
  status: 'ステータス',
  priority: 'Priority',
  dueDate: 'Duedate',
  assignees: 'Assignees',
} as const;
const limit = 100;

type FieldCode = (typeof fields)[keyof typeof fields];
const fieldTypes: { [Code in FieldCode]: TodoAppRecord[Code]['type'] } = {
  [fields.title]: 'SINGLE_LINE_TEXT',
  [fields.status]: 'STATUS',
  [fields.priority]: 'DROP_DOWN',
  [fields.dueDate]: 'DATE',
  [fields.assignees]: 'USER_SELECT',
};

// 取得したレコードに fields のフィールドがすべてあり、種類も合っているかを確かめ、問題があれば表示用のメッセージを返す。
// 閲覧権限のないフィールドも応答に含まれないため、アクセス権も確認するよう案内する。
// レコードが 0 件のアプリでは確かめられない。
export function describeFieldProblem(
  records: ReadonlyArray<Record<string, { type: string }>>,
): string | undefined {
  const record = records[0];
  if (!record) return undefined;
  const missing = Object.keys(fieldTypes).filter((code) => !record[code]);
  if (missing.length > 0) {
    return (
      'To Do アプリのフィールドが見つかりません（' +
      missing.join('、') +
      '）。アプリ URL と、フィールドコード・フィールドのアクセス権を確認してください。'
    );
  }
  const mismatched = Object.entries(fieldTypes)
    .filter(([code, type]) => record[code]?.type !== type)
    .map(([code]) => code);
  if (mismatched.length > 0) {
    return (
      'To Do アプリのフィールドの種類が違います（' +
      mismatched.join('、') +
      '）。アプリ URL と、フィールドの種類を確認してください。'
    );
  }
  return undefined;
}

export type RecordsResponse = { records: TodoAppRecord[]; totalCount: string | null };

// 最新の To Do を、新しい順に最大 limit 件取得する。fields を指定しないので、全フィールドが返る。
// See: https://cybozu.dev/ja/kintone/docs/rest-api/records/get-records/
export function fetchTasks(client: KintoneRestAPIClient, appId: string): Promise<RecordsResponse> {
  return request(
    client.record.getRecords<TodoAppRecord>({
      app: appId,
      query: 'order by $id desc limit ' + limit,
      totalCount: true,
    }),
  );
}

// レコードのステータスを進めるアクション。from と to はステータス名。
export type StatusAction = { name: string; from: string; to: string };
export type ProcessManagement = { statusOrder: string[]; actions: StatusAction[] };

// プロセス管理のステータス名を設定の順番（index）で、アクションを画面と同じ順番で返す。
// 次の作業者を選ぶ必要があるアクションは、サイドパネルでは選べないので除く。
// 同じステータスに同じ名前で複数あるアクションも、API では区別できずエラーになるので除く。
// 運用環境の設定は、アプリのレコードを閲覧できる利用者なら取得できる。
// See: https://cybozu.dev/ja/kintone/docs/rest-api/apps/settings/get-process-management-settings/
export async function fetchProcessManagement(
  client: KintoneRestAPIClient,
  appId: string,
): Promise<ProcessManagement> {
  const { enable, states, actions } = await request(
    client.app.getProcessManagement({ app: appId }),
  );
  if (!enable || !states) return { statusOrder: [], actions: [] };
  const needsAssignee = (status: string) => {
    const assignee = states[status]?.assignee;
    return assignee?.type === 'ONE' && assignee.entities.length > 0;
  };
  const isUnique = (action: StatusAction) =>
    actions?.filter(({ name, from }) => name === action.name && from === action.from).length === 1;
  return {
    statusOrder: Object.values(states)
      .sort((a, b) => Number(a.index) - Number(b.index))
      .map((state) => state.name),
    actions: (actions ?? [])
      .filter((action) => !needsAssignee(action.to) && isUnique(action))
      .map(({ name, from, to }) => ({ name, from, to })),
  };
}

// アクションを実行して、レコードのステータスを進める。更新後のステータスとリビジョンを反映したレコードを返す。
// 先に provideRequestToken でトークンを用意しておく。
// 表示した後にほかの人が更新していた場合に失敗するよう、revision を付ける。
// アクションを実行できる利用者と条件は kintone が判定し、満たさなければエラーになる。
// See: https://cybozu.dev/ja/kintone/docs/rest-api/records/update-status/
export async function updateStatus(
  client: KintoneRestAPIClient,
  appId: string,
  record: TodoAppRecord,
  action: StatusAction,
): Promise<TodoAppRecord> {
  const { revision } = await request(
    client.record.updateRecordStatus({
      app: appId,
      id: record.$id.value,
      action: action.name,
      revision: record.$revision.value,
    }),
  );
  return {
    ...record,
    $revision: { ...record.$revision, value: revision },
    [fields.status]: { ...record[fields.status], value: action.to },
  };
}

export type StatusGroup = { status: string; records: TodoAppRecord[] };

// レコードをステータスごとにまとめ、statusOrder（プロセス管理の順番）に並べる。
export function groupByStatus(records: TodoAppRecord[], statusOrder: string[]): StatusGroup[] {
  const groups = Map.groupBy(records, (record) => record[fields.status].value || 'ステータスなし');
  const rank = (status: string) => {
    const index = statusOrder.indexOf(status);
    return index === -1 ? statusOrder.length : index;
  };
  return [...groups]
    .map(([status, statusRecords]) => ({ status, records: statusRecords }))
    .sort((a, b) => rank(a.status) - rank(b.status));
}
