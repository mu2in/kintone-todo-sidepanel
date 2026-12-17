import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { defineConfig } from 'wxt';

const { CHROME_BINARY: chromeBinary } = loadEnv('development', process.cwd(), 'CHROME_BINARY');

export default defineConfig({
  targetBrowsers: ['chrome'],
  manifestVersion: 3,
  imports: false,
  modules: ['@wxt-dev/module-react', '@wxt-dev/auto-icons'],
  autoIcons: {
    baseIconPath: resolve('src/assets/icon.svg'),
    sizes: [16, 32, 48, 128],
    developmentIndicator: 'overlay',
  },
  srcDir: 'src',
  publicDir: 'src/public',
  outDir: 'dist',
  vite: () => ({ optimizeDeps: { entries: ['src/**/*.html'] } }),
  webExt: chromeBinary ? { binaries: { chrome: chromeBinary } } : undefined,
  manifest: {
    name: 'Kintone To Do サイドパネル',
    description: 'Kintone の To Do アプリを Chrome のサイドパネルで確認できます。',
    minimum_chrome_version: '123',
    permissions: ['storage', 'contextMenus', 'declarativeNetRequestWithHostAccess'],
    host_permissions: ['https://*.cybozu.com/*'],
    action: {
      default_title: 'Kintone To Do を開く',
    },
  },
  zip: {
    artifactTemplate: '{{name}}-{{version}}-{{browser}}{{modeSuffix}}.zip',
  },
});
