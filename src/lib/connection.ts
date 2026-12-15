// 保存する接続設定。認証は kintone のログインセッションで行うので、認証情報は保存しない。
export type Connection = {
  appUrl: string;
  allowUpdate?: boolean;
};

export type KintoneApp = {
  origin: string;
  appId: string;
  appUrl: string;
};

export function parseAppUrl(value: string): KintoneApp {
  const url = new URL(value);
  const appId = url.pathname.match(/^\/k\/([1-9]\d*)(?:\/(?:show\/?)?)?$/)?.[1];
  if (
    url.protocol !== 'https:' ||
    !/^[a-z0-9-]+\.cybozu\.com$/.test(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    !appId
  ) {
    throw new Error('アプリ URL を https://example.cybozu.com/k/123/ の形式で入力してください。');
  }
  return { origin: url.origin, appId, appUrl: url.origin + '/k/' + appId + '/' };
}

export function getDevelopmentConnection(appUrl: string | undefined): Connection | undefined {
  const url = appUrl?.trim();
  if (!url) return undefined;

  try {
    return { appUrl: parseAppUrl(url).appUrl };
  } catch {
    return undefined;
  }
}
