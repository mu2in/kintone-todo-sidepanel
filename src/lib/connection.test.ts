import { describe, expect, it } from 'vitest';
import { getDevelopmentConnection, parseAppUrl } from './connection';

describe(parseAppUrl, () => {
  it.each([
    'https://example.cybozu.com/k/123/',
    'https://example.cybozu.com/k/123',
    'https://example.cybozu.com/k/123/show',
    'https://example.cybozu.com/k/123/?view=456',
  ])('%s からアプリ ID を読み取る', (value) => {
    expect(parseAppUrl(value)).toEqual({
      origin: 'https://example.cybozu.com',
      appId: '123',
      appUrl: 'https://example.cybozu.com/k/123/',
    });
  });

  it.each([
    ['HTTP', 'http://example.cybozu.com/k/123/'],
    ['cybozu.com 以外のドメイン', 'https://example.com/k/123/'],
    ['ポート番号つき', 'https://example.cybozu.com:8443/k/123/'],
    ['ユーザー情報つき', 'https://user:pass@example.cybozu.com/k/123/'],
    ['アプリ ID なし', 'https://example.cybozu.com/k/'],
    ['アプリ ID が 0 始まり', 'https://example.cybozu.com/k/0123/'],
    ['スペースの URL', 'https://example.cybozu.com/k/guest/1/123/'],
  ])('%s の URL はエラーにする', (_, value) => {
    expect(() => parseAppUrl(value)).toThrow('https://example.cybozu.com/k/123/');
  });
});

describe(getDevelopmentConnection, () => {
  it('URL があれば接続設定を返す', () => {
    expect(getDevelopmentConnection(' https://example.cybozu.com/k/123 ')).toEqual({
      appUrl: 'https://example.cybozu.com/k/123/',
    });
  });

  it.each([
    ['URL がない', undefined],
    ['URL が空', ' '],
    ['URL の形式が違う', 'https://example.com/k/123/'],
  ])('%s 場合は undefined を返す', (_, appUrl) => {
    expect(getDevelopmentConnection(appUrl)).toBeUndefined();
  });
});
