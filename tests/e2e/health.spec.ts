import { test, expect } from '@playwright/test';

test('health endpoint is available', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body.ok).toBeTruthy();
});

test('protected APIs reject unauthenticated requests', async ({ request }) => {
  expect((await request.get('/api/workspace')).status()).toBe(401);
  expect((await request.get('/api/auth/accounts')).status()).toBe(401);
  expect((await request.get('/api/dingtalk/daily-report-sync')).status()).toBe(401);
  expect((await request.get('/api/knowledge/sync')).status()).toBe(401);
  expect((await request.patch('/api/members/fde-chuke/gitlab', { data: { gitlabUsername: 'x' } })).status()).toBe(401);
});
