import { test, expect } from '@playwright/test';

const DOCUMENTS = [
  {
    path: '/regulations/fde-department-policy-v1.0-internal.html',
    title: 'FDE 部门管理制度 · V1.0（内部试运行）',
  },
  {
    path: '/regulations/dingtalk-org-coverage-v1.0-interactive.html',
    title: '钉钉组织覆盖快照',
  },
];

test('regulation documents are served as standalone HTML', async ({ request }) => {
  for (const doc of DOCUMENTS) {
    const response = await request.get(doc.path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(await response.text()).toContain(doc.title);
  }
});
