import { type ReactNode, useEffect, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { type Connection, getDevelopmentConnection, parseAppUrl } from '../../lib/connection';
import {
  type RecordsResponse,
  type StatusAction,
  describeFieldProblem,
  fetchProcessManagement,
  fetchTasks,
  fields,
  groupByStatus,
  updateStatus,
} from '../../lib/kintone/api';
import {
  KintoneConnectionError,
  KintoneRequestError,
  createClient,
} from '../../lib/kintone/client';
import { clearFrameRule, provideRequestToken } from '../../lib/kintone/request-token';
import type { TodoAppRecord } from '../../lib/kintone/types';
import '../../style.css';
import './style.css';

function TaskCard({
  record,
  appUrl,
  actions,
  updating,
  onAction,
}: {
  record: TodoAppRecord;
  appUrl: string;
  actions: StatusAction[];
  updating: boolean;
  onAction: (record: TodoAppRecord, action: StatusAction) => void;
}) {
  const id = record.$id.value;
  const priority = record[fields.priority].value;
  const dueDate = record[fields.dueDate].value;
  const assignees = record[fields.assignees].value.map((user) => user.name).join('、');
  // ステータスは見出しに出すので、カードには表示しない。
  const metadata = [
    priority && '優先度 ' + priority,
    dueDate && '締切 ' + dueDate,
    assignees && '担当 ' + assignees,
  ].filter(Boolean);

  return (
    <li>
      <a
        className="task-title"
        href={appUrl + 'show#record=' + encodeURIComponent(id)}
        target="_blank"
        rel="noopener noreferrer"
      >
        {record[fields.title].value || 'レコード #' + id}
      </a>
      <p className="task-meta" hidden={metadata.length === 0}>
        {metadata.join(' / ')}
      </p>
      {actions.length > 0 && (
        <div className="task-actions">
          {actions.map((action) => (
            <button
              key={action.name}
              type="button"
              disabled={updating}
              onClick={() => onAction(record, action)}
            >
              {action.name}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

type View = {
  message: ReactNode;
  records?: TodoAppRecord[];
  statusOrder?: string[];
  actions?: StatusAction[];
  appUrl?: string;
  error?: boolean;
};

function countMessage({ records, totalCount }: RecordsResponse) {
  if (records.length === 0) return '表示できる To Do がありません。';
  if (Number(totalCount) > records.length) {
    return totalCount + ' 件のうち最新 ' + records.length + ' 件';
  }
  return records.length + ' 件';
}

function SidePanel() {
  const [revision, reload] = useReducer((value: number) => value + 1, 0);
  const [view, setView] = useState<View>({ message: 'To Do を取得しています…' });
  const [updating, setUpdating] = useState(false);
  const latestRevision = useRef(revision);
  const { appUrl: listUrl, records, statusOrder = [], actions = [] } = view;

  useEffect(() => {
    const onStorageChange: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      area,
    ) => {
      if (area === 'local' && changes.connection) reload();
    };
    browser.storage.onChanged.addListener(onStorageChange);
    browser.permissions.onAdded.addListener(reload);
    return () => {
      browser.storage.onChanged.removeListener(onStorageChange);
      browser.permissions.onAdded.removeListener(reload);
    };
  }, [reload]);

  useEffect(() => {
    clearFrameRule().catch(console.error);
  }, []);

  useEffect(() => {
    latestRevision.current = revision;
    const controller = new AbortController();
    const signal = controller.signal;
    setView({ message: 'To Do を取得しています…' });

    async function loadTasks() {
      let appUrl: string | undefined;
      let errorMessage = '接続設定を読み込めませんでした。';
      try {
        const { connection: saved } = await browser.storage.local.get<{
          connection?: Connection;
        }>('connection');
        if (signal.aborted) return;
        const connection =
          saved ??
          (import.meta.env.DEV
            ? getDevelopmentConnection(import.meta.env.WXT_DEV_APP_URL)
            : undefined);
        if (!connection) {
          setView({
            message: (
              <>
                <a
                  href={browser.runtime.getURL('/options.html')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  設定画面
                </a>
                で、アプリ URL を入力してください。
              </>
            ),
          });
          return;
        }
        errorMessage = 'To Do を取得できませんでした。';
        const app = parseAppUrl(connection.appUrl);
        appUrl = app.appUrl;
        const granted = await browser.permissions.contains({ origins: [app.origin + '/*'] });
        if (signal.aborted) return;
        if (!granted) {
          setView({
            appUrl,
            message: 'Chrome の拡張機能の設定で、Kintone へのサイトアクセスを許可してください。',
          });
          return;
        }

        // レコードと、見出しの並び順とアクションのボタンに使うプロセス管理の設定を同時に取得する。
        const client = createClient(app.origin);
        const [result, process] = await Promise.all([
          fetchTasks(client, app.appId),
          fetchProcessManagement(client, app.appId),
        ]);
        // 取得中に設定の変更や再取得があった場合は、古い結果を表示しない。
        if (signal.aborted) return;
        const problem = describeFieldProblem(result.records);
        if (problem) {
          setView({ appUrl, message: problem, error: true });
          return;
        }
        setView({
          appUrl,
          records: result.records,
          statusOrder: process.statusOrder,
          // 設定画面で許可した場合だけ、ステータスを更新するボタンを表示する。
          actions: connection.allowUpdate ? process.actions : [],
          message: countMessage(result),
        });
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof KintoneRequestError) errorMessage = error.message;
        setView({ appUrl, message: errorMessage, error: true });
      }
    }

    loadTasks().catch(console.error);
    return () => controller.abort();
  }, [revision]);

  async function runAction(record: TodoAppRecord, action: StatusAction) {
    if (!listUrl) return;
    setUpdating(true);
    setView((current) => ({
      ...current,
      message: 'ステータスを更新しています…',
      error: false,
    }));
    try {
      const app = parseAppUrl(listUrl);
      await provideRequestToken(app);
      const updated = await updateStatus(createClient(app.origin), app.appId, record, action);
      // 更新中に設定の変更などで一覧が取り直された場合は、更新前の内容かもしれないので、もう一度取り直す。
      if (latestRevision.current !== revision) {
        reload();
        return;
      }
      // 通常は一覧を取り直さず、更新したレコードだけを差し替える。
      setView((current) => ({
        ...current,
        records: current.records?.map((item) =>
          item.$id.value === updated.$id.value ? updated : item,
        ),
        message: 'ステータスを「' + action.to + '」に更新しました。',
      }));
    } catch (error) {
      const reason = error instanceof KintoneRequestError ? error.message : '';
      const message =
        error instanceof KintoneConnectionError
          ? 'Kintone の応答を確認できませんでした。ステータスが更新されている場合もあるので、「再取得」を押して確認してください。'
          : 'ステータスを更新できませんでした。' + reason;
      setView((current) => ({ ...current, message, error: true }));
    } finally {
      setUpdating(false);
    }
  }

  async function openAddRecord() {
    if (!listUrl) return;
    try {
      // Kintone のレコード追加画面を新しいタブで開く。
      await browser.tabs.create({ url: listUrl + 'edit' });
    } catch {
      setView((current) => ({ ...current, message: '追加画面を開けませんでした。', error: true }));
    }
  }

  return (
    <>
      <header>
        <h1>Kintone To Do</h1>
        <div className="actions">
          <button id="add" type="button" onClick={openAddRecord} disabled={!listUrl}>
            追加
          </button>
          <button id="reload" type="button" onClick={reload} disabled={!listUrl || updating}>
            再取得
          </button>
        </div>
      </header>
      <main>
        {listUrl && (
          <a id="app-link" href={listUrl} target="_blank" rel="noopener noreferrer">
            Kintone で一覧を開く ↗
          </a>
        )}
        <p id="status" role="status" data-error={view.error || undefined}>
          {view.message}
        </p>
        <div id="tasks">
          {listUrl &&
            records &&
            groupByStatus(records, statusOrder).map((group) => (
              <details key={group.status} className="status-group" open>
                <summary>
                  {group.status}
                  <span className="count">{group.records.length}</span>
                </summary>
                <ul aria-label={group.status + 'の To Do'}>
                  {group.records.map((record) => (
                    <TaskCard
                      key={record.$id.value}
                      record={record}
                      appUrl={listUrl}
                      actions={actions.filter((action) => action.from === group.status)}
                      updating={updating}
                      onAction={runAction}
                    />
                  ))}
                </ul>
              </details>
            ))}
        </div>
      </main>
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません。');
createRoot(root).render(<SidePanel />);
