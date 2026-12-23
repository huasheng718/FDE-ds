import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mocks = vi.hoisted(() => ({ getBranch: vi.fn(), createBranch: vi.fn(), putContent: vi.fn(), createPullRequest: vi.fn(), audit: vi.fn() }));
vi.mock('../src/server/auth', () => ({ getAuthFromRequest: () => ({ user: { id: 'test' } }) }));
vi.mock('../src/server/db', () => ({ recordIssueSyncEvent: mocks.audit }));
vi.mock('../src/server/integrations/github/client', () => ({ getGitHubClient: () => mocks }));
import { POST } from '../src/app/api/repositories/sync/route';
const request = () => new NextRequest('http://localhost/api/repositories/sync', { method: 'POST', body: JSON.stringify({ issueId: 'issue-1', repoUrl: 'https://github.com/a/b.git', featureBranch: 'feature', targetBranch: 'main', filePath: 'new.txt', patch: 'content' }) });
describe('GitHub sync route boundary', () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.putContent.mockResolvedValue({}); mocks.createPullRequest.mockResolvedValue({ number: 1 }); });
  it('resolves source SHA and binds the stable issue ID', async () => {
    mocks.getBranch.mockResolvedValueOnce({ commit: { sha: 'base' } }).mockRejectedValueOnce(new Error('GITHUB_404:missing'));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mocks.createBranch).toHaveBeenCalledWith('a', 'b', 'feature', 'base');
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ issueId: 'issue-1' }));
  });
  it('does not create a branch following permission failure', async () => {
    mocks.getBranch.mockResolvedValueOnce({ commit: { sha: 'base' } }).mockRejectedValueOnce(new Error('GITHUB_403:denied'));
    expect((await POST(request())).status).toBe(502);
    expect(mocks.createBranch).not.toHaveBeenCalled();
    expect(mocks.putContent).not.toHaveBeenCalled();
  });
});
