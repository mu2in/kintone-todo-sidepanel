import { type ReactNode, type SubmitEvent, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { type Connection, type KintoneApp, parseAppUrl } from '../../lib/connection';
import { describeFieldProblem } from '../../lib/kintone/api';
import {
  KintoneLoginError,
  KintoneRequestError,
  createClient,
  request,
} from '../../lib/kintone/client';
import '../../style.css';
import './style.css';

function Options() {
  const [appUrl, setAppUrl] = useState('');
  const [allowUpdate, setAllowUpdate] = useState(false);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState<{ message: ReactNode; error: boolean }>({
    message: '',
    error: false,
  });

  useEffect(() => {
    browser.storage.local
      .get<{ connection?: Connection }>('connection')
      .then(({ connection }) => {
        if (connection) {
          setAppUrl(connection.appUrl);
          setAllowUpdate(connection.allowUpdate ?? false);
        } else if (import.meta.env.DEV) {
          setAppUrl(import.meta.env.WXT_DEV_APP_URL ?? '');
        }
      })
      .catch(() => setStatus({ message: '接続設定を読み込めませんでした。', error: true }))
      .finally(() => setBusy(false));
  }, []);

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    let app: KintoneApp;
    try {
      app = parseAppUrl(appUrl.trim());
    } catch {
      setStatus({
        message: 'アプリ URL を https://example.cybozu.com/k/123/ の形式で入力してください。',
        error: true,
      });
      return;
    }

    setBusy(true);
    try {
      // 更新の許可を取り消すだけなら、ログインしていなくても保存できるように、接続を確認しない。
      const { connection: saved } = await browser.storage.local.get<{ connection?: Connection }>(
        'connection',
      );
      if (saved?.allowUpdate && !allowUpdate && saved.appUrl === app.appUrl) {
        const connection: Connection = { appUrl: app.appUrl, allowUpdate };
        await browser.storage.local.set({ connection });
        setStatus({ message: 'ステータスの更新の許可を取り消しました。', error: false });
        setBusy(false);
        return;
      }
    } catch {
      setStatus({ message: '接続設定を保存できませんでした。', error: true });
      setBusy(false);
      return;
    }

    setStatus({ message: 'Kintone への接続を確認しています…', error: false });
    let problem: ReactNode;
    let hasRecords = false;
    try {
      // 保存する前に、ログイン中のセッションでアプリのレコードを 1 件取得し、表示に使うフィールドがあるかを確かめる。
      const { records } = await request(
        createClient(app.origin).record.getRecords({ app: app.appId, query: 'limit 1' }),
      );
      hasRecords = records.length > 0;
      problem = describeFieldProblem(records);
    } catch (error) {
      if (error instanceof KintoneLoginError) {
        problem = (
          <>
            Kintone にログインしていません。
            <a href={app.appUrl} target="_blank" rel="noopener noreferrer">
              ログイン
            </a>
            してから、もう一度「保存」を押してください。
          </>
        );
      } else if (error instanceof KintoneRequestError) {
        problem = error.message;
      } else {
        problem = 'Kintone への接続を確認できませんでした。';
      }
    }
    if (problem) {
      setStatus({ message: problem, error: true });
      setBusy(false);
      return;
    }

    try {
      const connection: Connection = { appUrl: app.appUrl, allowUpdate };
      await browser.storage.local.set({ connection });
      setAppUrl(connection.appUrl);
      setStatus({
        message: hasRecords
          ? '接続を確認し、設定を保存しました。'
          : '接続を確認し、設定を保存しました。レコードがないため、フィールドは確認できませんでした。',
        error: false,
      });
    } catch {
      setStatus({ message: '接続設定を保存できませんでした。', error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Kintone To Do の設定</h1>
      <p>To Do は、この Chrome でログインしている Kintone のアカウントで取得します。</p>
      <form id="connection" autoComplete="off" onSubmit={save}>
        <fieldset disabled={busy}>
          <label htmlFor="app-url">アプリ URL</label>
          <input
            id="app-url"
            type="url"
            placeholder="https://example.cybozu.com/k/123/"
            value={appUrl}
            onChange={(event) => setAppUrl(event.currentTarget.value)}
            required
          />
          <label className="checkbox">
            <input
              id="allow-update"
              type="checkbox"
              checked={allowUpdate}
              onChange={(event) => setAllowUpdate(event.currentTarget.checked)}
            />
            サイドパネルからステータスを更新できるようにする
          </label>
          <button type="submit">保存</button>
        </fieldset>
      </form>
      <p id="status" role="status" data-error={status.error || undefined}>
        {status.message}
      </p>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません。');
createRoot(root).render(<Options />);
