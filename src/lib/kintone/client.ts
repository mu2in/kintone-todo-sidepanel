import { KintoneRestAPIClient, KintoneRestAPIError } from '@kintone/rest-api-client';

const requestTimeoutMs = 15_000;

// request が作るエラー。メッセージは画面にそのまま表示できる。
export class KintoneRequestError extends Error {
  override name = 'KintoneRequestError';
}

// kintone にログインしていない場合のエラー。
export class KintoneLoginError extends KintoneRequestError {
  override name = 'KintoneLoginError';
}

// kintone の応答を受け取れなかった場合のエラー。書き込みでは、kintone 側で処理が済んでいる場合もある。
export class KintoneConnectionError extends KintoneRequestError {
  override name = 'KintoneConnectionError';
}

// kintone REST API を、Chrome でログイン中の kintone のセッションで呼び出すクライアントを作る。
// セッションはドメインごとなので、クライアントもドメイン（origin）ごとに作り、アプリは各メソッドで指定する。
// 書き込み（POST・PUT・DELETE）には CSRF トークンも必要なので、先に provideRequestToken で用意する。
// See: https://cybozu.dev/ja/kintone/docs/rest-api/overview/authentication/
export function createClient(origin: string): KintoneRestAPIClient {
  return new KintoneRestAPIClient({ baseUrl: origin });
}

// API の呼び出しにタイムアウトを付け、kintone のエラーと通信エラーを表示用のメッセージに変える。
// ブラウザーではクライアントにタイムアウトを指定できないため、ここで待つのを打ち切る。通信そのものは中止しない。
export async function request<T>(
  apiCall: Promise<T>,
  timeoutMs: number = requestTimeoutMs,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(connectionError()), timeoutMs);
  });
  try {
    return await Promise.race([apiCall, timeout]);
  } catch (error) {
    throw toDisplayError(error);
  } finally {
    clearTimeout(timer);
  }
}

function connectionError(cause?: unknown): KintoneConnectionError {
  return new KintoneConnectionError(
    'kintone に接続できませんでした。接続先とネットワークを確認してください。',
    { cause },
  );
}

// 表示用のメッセージに変えられないエラーは、そのまま返す。
function toDisplayError(error: unknown): unknown {
  if (error instanceof KintoneRestAPIError) {
    if (error.status === 401) {
      return new KintoneLoginError(
        'kintone にログインしていません。ログインしてから、もう一度お試しください。',
        { cause: error },
      );
    }
    if (error.code === 'GAIA_CO02') {
      return new KintoneRequestError(
        'ほかの変更と重なりました。「再取得」を押してから、もう一度お試しください。',
        { cause: error },
      );
    }
    const code = error.code ? ' / ' + error.code : '';
    return new KintoneRequestError(
      'kintone API のエラー（HTTP ' +
        error.status +
        code +
        '）。アプリ URL と、アプリへのアクセス権を確認してください。',
      { cause: error },
    );
  }
  // 応答を受け取れなかった場合は、クライアントが内部で使う axios のエラーがそのまま届く。
  if (error instanceof Error && error.name === 'AxiosError') return connectionError(error);
  return error;
}
