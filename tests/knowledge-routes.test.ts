import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  sync: vi.fn(),
  state: vi.fn(),
  createDoc: vi.fn(),
  client: vi.fn(),
  configured: vi.fn(),
  snapshot: vi.fn(),
}));

vi.mock('../src/server/auth', () => ({ getAuthFromRequest: mocks.auth }));
vi.mock('../src/server/db', () => ({
  getDb: () => ({
    prepare: () => ({
      get: () => ({ name: '明安' }),
    }),
  }),
  getWorkspaceSnapshot: mocks.snapshot,
}));
vi.mock('../src/server/knowledge/knowledgeSync', () => ({
  syncKnowledgeFromGitLab: mocks.sync,
  getKnowledgeSyncState: mocks.state,
  createKnowledgeDocInGitLab: mocks.createDoc,
}));
vi.mock('../src/server/knowledge/gitlabClient', () => ({
  isGitLabKnowledgeConfigured: mocks.configured,
}));

import { GET as getSync, POST as postSync } from '../src/app/api/knowledge/sync/route';
import { POST as postDoc } from '../src/app/api/knowledge/route';

const request = (url: string, method = 'GET', body?: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.mockReturnValue({ last_status: 'success', file_count: 3 });
  mocks.configured.mockReturnValue(true);
});

describe('knowledge sync routes', () => {
  it('rejects unauthenticated requests', async () => {
    mocks.auth.mockReturnValue(null);
    expect((await getSync(request('/api/knowledge/sync'))).status).toBe(401);
    expect((await postSync(request('/api/knowledge/sync', 'POST'))).status).toBe(401);
  });

  it('returns sync state with configuration info', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'member' } });
    const res = await getSync(request('/api/knowledge/sync'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      state: { last_status: 'success', file_count: 3 },
      configured: true,
      repository: 'ai/fde-agent',
    });
  });

  it('requires lead/admin for manual sync', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'member' } });
    expect((await postSync(request('/api/knowledge/sync', 'POST'))).status).toBe(403);
    mocks.auth.mockReturnValue({ user: { id: 'u2', role: 'bp_viewer' } });
    expect((await postSync(request('/api/knowledge/sync', 'POST'))).status).toBe(403);
  });

  it('runs sync and maps failures to 502', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'admin' } });
    mocks.sync.mockResolvedValueOnce({ status: 'success', message: 'ok', fileCount: 3 });
    const ok = await postSync(request('/api/knowledge/sync', 'POST'));
    expect(ok.status).toBe(200);
    mocks.sync.mockResolvedValueOnce({ status: 'failed', message: '读取失败', fileCount: 0, error: 'GITLAB_500' });
    const failed = await postSync(request('/api/knowledge/sync', 'POST'));
    expect(failed.status).toBe(502);
  });
});

describe('knowledge doc creation route', () => {
  it('rejects unauthenticated and read-only users', async () => {
    mocks.auth.mockReturnValue(null);
    expect((await postDoc(request('/api/knowledge', 'POST', {}))).status).toBe(401);
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'bp_viewer' } });
    expect((await postDoc(request('/api/knowledge', 'POST', {}))).status).toBe(403);
  });

  it('validates layer, title and summary', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'member', name: '成员' } });
    expect((await postDoc(request('/api/knowledge', 'POST', { layerId: 'nope', title: 'x' }))).status).toBe(400);
    expect((await postDoc(request('/api/knowledge', 'POST', { layerId: 'repos', title: '' }))).status).toBe(400);
    expect(
      (await postDoc(request('/api/knowledge', 'POST', { layerId: 'repos', title: 't', summary: 'x'.repeat(2001) }))).status,
    ).toBe(400);
  });

  it('creates the doc, syncs and returns the refreshed workspace', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'member', name: '成员' } });
    mocks.createDoc.mockResolvedValue({ status: 'created', path: '工程资产/代码仓/说明.md', url: 'https://x', message: '已写入' });
    mocks.sync.mockResolvedValue({ status: 'success', message: '已从 fde-agent 同步 1 份知识文档', fileCount: 1 });
    mocks.snapshot.mockReturnValue({ knowledgeLayers: [] });
    const res = await postDoc(request('/api/knowledge', 'POST', { layerId: 'repos', title: '说明', summary: '摘要', authorMemberId: 'fde-mingan' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.path).toBe('工程资产/代码仓/说明.md');
    expect(body.sync.status).toBe('success');
    expect(mocks.createDoc).toHaveBeenCalledWith({
      layerId: 'repos',
      title: '说明',
      summary: '摘要',
      authorName: '明安',
    });
  });

  it('maps repository write failures to 502', async () => {
    mocks.auth.mockReturnValue({ user: { id: 'u1', role: 'member', name: '成员' } });
    mocks.createDoc.mockResolvedValue({ status: 'failed', message: '未配置 GITLAB_TOKEN', error: 'GITLAB_NOT_CONFIGURED' });
    const res = await postDoc(request('/api/knowledge', 'POST', { layerId: 'repos', title: '说明' }));
    expect(res.status).toBe(502);
  });
});
