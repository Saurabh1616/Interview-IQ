import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', env: { NODE_ENV: 'test' }, globalSetup: './tests/globalSetup.ts', setupFiles: './tests/setup.ts', testTimeout: 20_000, hookTimeout: 120_000 },
});
