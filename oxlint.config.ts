import reactTypescriptConfig from '@cybozu/oxlint-config/presets/react-typescript';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [reactTypescriptConfig],
  ignorePatterns: ['.wxt/**', 'dist/**', 'node_modules/**'],
  options: {
    denyWarnings: true,
    reportUnusedDisableDirectives: 'error',
    respectEslintDisableDirectives: false,
    typeAware: true,
  },
});
