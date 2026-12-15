import { browser } from 'wxt/browser';
import type { KintoneApp } from '../connection';
import { KintoneRequestError } from './client';

const frameRuleId = 1;
const timeoutMs = 15_000;

// 書き込みに必要な CSRF トークンを kintone の画面から取得し、公式クライアントが読める場所に置く。
// 公式クライアントにはトークンを渡すオプションがなく、グローバルの kintone.getRequestToken() を呼ぶため、同じ形で用意する。
// 公式クライアントはトークンを使い回すので、書き込むときは、この関数の後に新しいクライアントを作る。
// See: https://cybozu.dev/ja/kintone/docs/js-api/api/get-csrf-token/
export async function provideRequestToken(app: KintoneApp): Promise<void> {
  await allowFrame(app.origin);
  try {
    const token = await readRequestToken(app);
    Object.assign(globalThis, { kintone: { getRequestToken: () => token } });
  } finally {
    await clearFrameRule();
  }
}

// 埋め込みの許可を取り消す。トークンの取得中にサイドパネルが閉じられると許可が残るので、開いたときにも呼ぶ。
export async function clearFrameRule(): Promise<void> {
  await browser.declarativeNetRequest.updateSessionRules({ removeRuleIds: [frameRuleId] });
}

// kintone の画面は X-Frame-Options で別ドメインへの埋め込みを禁止している。
// この拡張機能が開く iframe に限り、トークンを取得する間だけヘッダーを外す。
async function allowFrame(origin: string): Promise<void> {
  await browser.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [frameRuleId],
    addRules: [
      {
        id: frameRuleId,
        condition: {
          initiatorDomains: [browser.runtime.id],
          requestDomains: [new URL(origin).hostname],
          resourceTypes: ['sub_frame'],
        },
        action: {
          type: 'modifyHeaders',
          responseHeaders: [{ header: 'x-frame-options', operation: 'remove' }],
        },
      },
    ],
  });
}

// アプリの画面を見えない iframe で開き、request-token.content.ts が送るトークンを待つ。
async function readRequestToken({ origin, appUrl }: KintoneApp): Promise<string> {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = appUrl;
  const listening = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      window.addEventListener(
        'message',
        (event: MessageEvent<{ requestToken?: unknown } | null>) => {
          if (event.source !== frame.contentWindow || event.origin !== origin) return;
          const token = event.data?.requestToken;
          if (typeof token === 'string') resolve(token);
        },
        { signal: listening.signal },
      );
      timer = setTimeout(() => {
        reject(
          new KintoneRequestError(
            'kintone の画面を読み込めませんでした。ログインしているかを確認してください。',
          ),
        );
      }, timeoutMs);
      document.body.append(frame);
    });
  } finally {
    clearTimeout(timer);
    listening.abort();
    frame.remove();
  }
}
