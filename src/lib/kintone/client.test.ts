import { KintoneRestAPIError } from '@kintone/rest-api-client';
import { describe, expect, it, vi } from 'vitest';
import { KintoneConnectionError, KintoneLoginError, KintoneRequestError, request } from './client';

function apiError(status: number, code: string) {
  return new KintoneRestAPIError({
    data: { id: 'example-id', code, message: 'エラー' },
    status,
    statusText: '',
    headers: {},
  });
}

describe(request, () => {
  it('成功した場合は、API の応答をそのまま返す', async () => {
    const response = { records: [], totalCount: '0' };

    await expect(request(Promise.resolve(response))).resolves.toBe(response);
  });

  it('ログインしていない場合は、ログインを促す', async () => {
    const result = request(Promise.reject(apiError(401, 'CB_AU01')));

    await expect(result).rejects.toThrow(KintoneLoginError);
    await expect(result).rejects.toThrow('kintone にログインしていません');
  });

  it('エラー応答では HTTP ステータスとエラーコードを含めて失敗する', async () => {
    const result = request(Promise.reject(apiError(403, 'GAIA_NO01')));

    await expect(result).rejects.toThrow(KintoneRequestError);
    await expect(result).rejects.toThrow('HTTP 403 / GAIA_NO01');
  });

  it('リビジョンが食い違う場合は、再取得を促す', async () => {
    const result = request(Promise.reject(apiError(409, 'GAIA_CO02')));

    await expect(result).rejects.toThrow(KintoneRequestError);
    await expect(result).rejects.toThrow('「再取得」を押してから');
  });

  it('通信エラーは、接続先とネットワークの確認を促す', async () => {
    const error = Object.assign(new Error('Network Error'), { name: 'AxiosError' });
    const result = request(Promise.reject(error));

    await expect(result).rejects.toThrow(KintoneConnectionError);
    await expect(result).rejects.toThrow('kintone に接続できませんでした');
  });

  it('時間内に応答がない場合も、接続できなかったものとして扱う', async () => {
    const result = request(new Promise<never>(vi.fn()), 1);

    await expect(result).rejects.toThrow(KintoneConnectionError);
    await expect(result).rejects.toThrow('kintone に接続できませんでした');
  });

  it('それ以外のエラーは、そのまま返す', async () => {
    const error = new Error('502: Bad Gateway');

    await expect(request(Promise.reject(error))).rejects.toBe(error);
  });
});
