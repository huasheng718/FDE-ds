import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3101', trace: 'retain-on-failure' },
  webServer: {
    command: 'npx next start -p 3101 -H 127.0.0.1',
    url: 'http://127.0.0.1:3101/api/health',
    reuseExistingServer: true,
    timeout: 120000,
    env: { FDE_COOKIE_SECURE: 'false' },
  },
});
