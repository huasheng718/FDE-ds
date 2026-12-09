import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:3101', trace: 'retain-on-failure' },
  webServer: { command: 'npm run start -- -p 3101', url: 'http://127.0.0.1:3101/api/health', reuseExistingServer: true, timeout: 120000 },
});
