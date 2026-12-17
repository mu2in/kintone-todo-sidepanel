import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAppUrl } from '../connection';
import { provideRequestToken } from './request-token';

const { updateSessionRules } = vi.hoisted(() => ({ updateSessionRules: vi.fn() }));
vi.mock('wxt/browser', () => ({
  browser: {
    runtime: { id: 'example-extension-id' },
    declarativeNetRequest: { updateSessionRules },
  },
}));

const app = parseAppUrl('https://example.cybozu.com/k/123/');
const frame = { contentWindow: {}, hidden: false, src: '', remove: vi.fn() };
const append = vi.fn();

// iframe の中の画面から届くメッセージの代わり。
function sendMessage(data: unknown, { source = frame.contentWindow, origin = app.origin } = {}) {
  window.dispatchEvent(Object.assign(new Event('message'), { data, source, origin }));
}

function providedToken() {
  return (globalThis as { kintone?: { getRequestToken: () => string } }).kintone?.getRequestToken();
}

describe(provideRequestToken, () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { createElement: () => frame, body: { append } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    Reflect.deleteProperty(globalThis, 'kintone');
  });

  it('アプリの画面を iframe で開き、届いたトークンを公式クライアントが読める場所に置く', async () => {
    append.mockImplementation(() => sendMessage({ requestToken: 'example-token' }));

    await provideRequestToken(app);

    expect(frame.src).toBe('https://example.cybozu.com/k/123/');
    expect(frame.remove).toHaveBeenCalledOnce();
    expect(providedToken()).toBe('example-token');
  });

  it('埋め込みを許可するのは、この拡張機能から接続先を開く間だけにする', async () => {
    append.mockImplementation(() => sendMessage({ requestToken: 'example-token' }));

    await provideRequestToken(app);

    expect(updateSessionRules).toHaveBeenCalledTimes(2);
    expect(updateSessionRules.mock.calls[0]?.[0]).toMatchObject({
      addRules: [
        {
          condition: {
            initiatorDomains: ['example-extension-id'],
            requestDomains: ['example.cybozu.com'],
            resourceTypes: ['sub_frame'],
          },
        },
      ],
    });
    expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [1] });
  });

  it('ほかの画面やドメインからのメッセージは使わない', async () => {
    append.mockImplementation(() => {
      sendMessage({ requestToken: 'other-window' }, { source: {} });
      sendMessage({ requestToken: 'other-origin' }, { origin: 'https://example.com' });
      sendMessage(null);
      sendMessage({ requestToken: 'example-token' });
    });

    await provideRequestToken(app);

    expect(providedToken()).toBe('example-token');
  });

  it('時間内にトークンが届かなければ失敗し、埋め込みの許可も取り消す', async () => {
    vi.useFakeTimers();

    const result = expect(provideRequestToken(app)).rejects.toThrow(
      'Kintone の画面を読み込めませんでした',
    );
    await vi.advanceTimersByTimeAsync(15_000);
    await result;

    expect(providedToken()).toBeUndefined();
    expect(frame.remove).toHaveBeenCalledOnce();
    expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [1] });
  });
});
