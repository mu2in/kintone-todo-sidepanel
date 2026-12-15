import type { KintoneRestAPIClient } from '@kintone/rest-api-client';
import { describe, expect, it, vi } from 'vitest';
import {
  describeFieldProblem,
  fetchProcessManagement,
  fetchTasks,
  groupByStatus,
  updateStatus,
} from './api';
import type { TodoAppRecord } from './types';

// 使うメソッドだけを差し替えたクライアント。Node.js ではセッション認証のクライアントを作れない。
function stubClient(response: unknown) {
  const getRecords = vi.fn().mockResolvedValue(response);
  const getProcessManagement = vi.fn().mockResolvedValue(response);
  const updateRecordStatus = vi.fn().mockResolvedValue(response);
  const client = {
    record: { getRecords, updateRecordStatus },
    app: { getProcessManagement },
  } as unknown as KintoneRestAPIClient;
  return { client, getRecords, getProcessManagement, updateRecordStatus };
}

function todo(id: string, status = ''): TodoAppRecord {
  const user = { code: 'example-user', name: 'サンプル ユーザー' };
  const time = '2026-12-01T00:00:00Z';
  return {
    $id: { type: '__ID__', value: id },
    $revision: { type: '__REVISION__', value: '1' },
    レコード番号: { type: 'RECORD_NUMBER', value: id },
    To_Do: { type: 'SINGLE_LINE_TEXT', value: 'To Do ' + id },
    ステータス: { type: 'STATUS', value: status },
    作業者: { type: 'STATUS_ASSIGNEE', value: [] },
    Priority: { type: 'DROP_DOWN', value: null },
    Assignees: { type: 'USER_SELECT', value: [] },
    From: { type: 'DATE', value: null },
    To: { type: 'DATE', value: null },
    Duedate: { type: 'DATE', value: null },
    Details: { type: 'MULTI_LINE_TEXT', value: '' },
    Attachments: { type: 'FILE', value: [] },
    カテゴリー: { type: 'CATEGORY', value: [] },
    作成者: { type: 'CREATOR', value: user },
    作成日時: { type: 'CREATED_TIME', value: time },
    更新者: { type: 'MODIFIER', value: user },
    更新日時: { type: 'UPDATED_TIME', value: time },
  };
}

describe(fetchTasks, () => {
  it('最新のレコードを、fields を指定せずに全フィールド取得する', async () => {
    const response = { records: [todo('1', '未着手')], totalCount: '1' };
    const { client, getRecords } = stubClient(response);

    await expect(fetchTasks(client, '123')).resolves.toEqual(response);

    expect(getRecords).toHaveBeenCalledExactlyOnceWith({
      app: '123',
      query: 'order by $id desc limit 100',
      totalCount: true,
    });
  });
});

describe(fetchProcessManagement, () => {
  const anyone = { type: 'ONE', entities: [] };

  it('ステータス名を index の順に、アクションを設定の順に返す', async () => {
    const start = { name: '作業開始', from: '未着手', to: '作業中' };
    const finish = { name: '完了する', from: '作業中', to: '完了' };
    const { client, getProcessManagement } = stubClient({
      enable: true,
      states: {
        完了: { name: '完了', index: '2', assignee: anyone },
        未着手: { name: '未着手', index: '0', assignee: anyone },
        作業中: { name: '作業中', index: '1', assignee: anyone },
      },
      actions: [
        { ...start, filterCond: '', type: 'PRIMARY' },
        { ...finish, filterCond: '', type: 'PRIMARY' },
      ],
    });

    await expect(fetchProcessManagement(client, '123')).resolves.toEqual({
      statusOrder: ['未着手', '作業中', '完了'],
      actions: [start, finish],
    });
    expect(getProcessManagement).toHaveBeenCalledExactlyOnceWith({ app: '123' });
  });

  it('次の作業者を選ぶ必要があるアクションは除く', async () => {
    const entities = [{ entity: { type: 'USER', code: 'example-user' }, includeSubs: false }];
    const { client } = stubClient({
      enable: true,
      states: {
        未着手: { name: '未着手', index: '0', assignee: anyone },
        確認中: { name: '確認中', index: '1', assignee: { type: 'ONE', entities } },
        作業中: { name: '作業中', index: '2', assignee: { type: 'ANY', entities } },
      },
      actions: [
        { name: '確認を依頼', from: '未着手', to: '確認中', filterCond: '', type: 'PRIMARY' },
        { name: '作業開始', from: '未着手', to: '作業中', filterCond: '', type: 'PRIMARY' },
      ],
    });

    const { actions } = await fetchProcessManagement(client, '123');
    expect(actions.map((action) => action.name)).toEqual(['作業開始']);
  });

  it('同じステータスに同じ名前で複数あるアクションは除く', async () => {
    const apply = { name: '申請する', filterCond: '', type: 'PRIMARY' };
    const { client } = stubClient({
      enable: true,
      states: {
        未着手: { name: '未着手', index: '0', assignee: anyone },
        確認中: { name: '確認中', index: '1', assignee: anyone },
        作業中: { name: '作業中', index: '2', assignee: anyone },
      },
      actions: [
        { ...apply, from: '未着手', to: '確認中' },
        { ...apply, from: '未着手', to: '作業中' },
        { ...apply, from: '確認中', to: '作業中' },
      ],
    });

    const { actions } = await fetchProcessManagement(client, '123');
    expect(actions).toEqual([{ name: '申請する', from: '確認中', to: '作業中' }]);
  });

  it('プロセス管理が無効なら空の配列を返す', async () => {
    const { client } = stubClient({ enable: false, states: null, actions: null });

    await expect(fetchProcessManagement(client, '123')).resolves.toEqual({
      statusOrder: [],
      actions: [],
    });
  });
});

describe(updateStatus, () => {
  it('表示しているリビジョンを付けてアクションを実行し、更新後のレコードを返す', async () => {
    const { client, updateRecordStatus } = stubClient({ revision: '3' });
    const action = { name: '作業開始', from: '未着手', to: '作業中' };

    const record = todo('5', '未着手');

    await expect(updateStatus(client, '123', record, action)).resolves.toEqual({
      ...record,
      $revision: { type: '__REVISION__', value: '3' },
      ステータス: { type: 'STATUS', value: '作業中' },
    });

    expect(updateRecordStatus).toHaveBeenCalledExactlyOnceWith({
      app: '123',
      id: '5',
      action: '作業開始',
      revision: '1',
    });
  });
});

describe(describeFieldProblem, () => {
  it('表示に使うフィールドがすべてあれば、何も返さない', () => {
    expect(describeFieldProblem([todo('1')])).toBeUndefined();
  });

  it('レコードが 0 件なら確かめられないので、何も返さない', () => {
    expect(describeFieldProblem([])).toBeUndefined();
  });

  it('足りないフィールドコードを含むメッセージを返す', () => {
    const { Assignees: _, Duedate: __, ...record } = todo('1');

    expect(describeFieldProblem([record])).toContain('（Duedate、Assignees）');
  });

  it('種類が違うフィールドコードを含むメッセージを返す', () => {
    const record = { ...todo('1'), Assignees: { type: 'SINGLE_LINE_TEXT', value: '' } };

    expect(describeFieldProblem([record])).toContain('種類が違います（Assignees）');
  });
});

describe(groupByStatus, () => {
  const statusOrder = ['未着手', '作業中', '完了'];

  it('ステータスごとにまとめ、statusOrder の順に並べる', () => {
    const records = [
      todo('4', '完了'),
      todo('3', '作業中'),
      todo('2', '未着手'),
      todo('1', '作業中'),
    ];

    expect(groupByStatus(records, statusOrder)).toEqual([
      { status: '未着手', records: [records[2]] },
      { status: '作業中', records: [records[1], records[3]] },
      { status: '完了', records: [records[0]] },
    ]);
  });

  it('statusOrder に無いステータスは、後ろに最初に出てきた順で並べる', () => {
    const records = [
      todo('4', '保留'),
      todo('3', '完了'),
      todo('2', '確認待ち'),
      todo('1', '保留'),
    ];

    expect(groupByStatus(records, statusOrder).map((group) => group.status)).toEqual([
      '完了',
      '保留',
      '確認待ち',
    ]);
  });

  it('ステータスが無いレコードは「ステータスなし」にまとめる', () => {
    const records = [todo('2'), todo('1')];

    expect(groupByStatus(records, statusOrder)).toEqual([{ status: 'ステータスなし', records }]);
  });
});
