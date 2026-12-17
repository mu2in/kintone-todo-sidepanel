import { defineContentScript } from 'wxt/utils/define-content-script';

type KintoneWindow = Window & { kintone?: { getRequestToken?: () => string } };

// サイドパネルが iframe で開いた Kintone の画面から、CSRF トークンをサイドパネルに渡す。
// kintone オブジェクトはページ側にしかないので、MAIN ワールドで実行する。
export default defineContentScript({
  matches: ['https://*.cybozu.com/k/*'],
  allFrames: true,
  world: 'MAIN',
  main() {
    // 通常のタブや、ほかのサイトに埋め込まれた画面では何もしない。
    const parentOrigin = window.location.ancestorOrigins[0];
    if (!parentOrigin?.startsWith('chrome-extension://')) return;

    // kintone オブジェクトの準備ができるまで待つ。
    const timer = setInterval(() => {
      const requestToken = (window as KintoneWindow).kintone?.getRequestToken?.();
      if (!requestToken) return;
      clearInterval(timer);
      window.parent.postMessage({ requestToken }, parentOrigin);
    }, 100);
  },
});
