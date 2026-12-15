import { defineConfig } from 'vitest/config';

export default defineConfig({
  tsconfig: 'tsconfig.test.json',
  test: {
    silent: 'passed-only',
  },
});
