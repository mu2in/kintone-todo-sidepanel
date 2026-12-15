import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import type { Connection } from '../lib/connection';

// ページを右クリックしたときのメニュー
const openSidePanelMenuId = 'openSidePanel';

// ツールバーのアイコンを右クリックしたときのメニュー
const menuItems = {
  openList: { title: 'kintone で To Do 一覧を開く', path: '' },
  addRecord: { title: 'kintone で To Do を追加する', path: 'edit' },
} as const;

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

    // メニュー項目は拡張機能のインストール時と更新時に作成する
    browser.contextMenus.create({
      id: openSidePanelMenuId,
      title: 'サイドパネルで To Do を開く',
      contexts: ['page', 'selection', 'link'],
    });
    for (const [id, { title }] of Object.entries(menuItems)) {
      browser.contextMenus.create({ id, title, contexts: ['action'] });
    }

    if (reason === 'install') {
      browser.runtime.openOptionsPage().catch(console.error);
    }
  });

  // クリックのリスナーは、Service Worker が起動するたびに登録する
  browser.contextMenus.onClicked.addListener(({ menuItemId }, tab) => {
    if (menuItemId === openSidePanelMenuId && tab) {
      // sidePanel.open はユーザー操作の直後に呼ぶ必要があるため、await を挟まずに呼ぶ。
      browser.sidePanel.open({ windowId: tab.windowId }).catch(console.error);
      return;
    }
    const item = Object.entries(menuItems).find(([id]) => id === menuItemId)?.[1];
    if (item) openKintone(item.path).catch(console.error);
  });
});

async function openKintone(path: string) {
  const { connection } = await browser.storage.local.get<{ connection?: Connection }>('connection');
  if (!connection) {
    // 接続設定がまだない場合は設定画面を開く。
    await browser.runtime.openOptionsPage();
    return;
  }
  await browser.tabs.create({ url: connection.appUrl + path });
}
