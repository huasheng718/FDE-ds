import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mocks = vi.hoisted(() => ({ auth: vi.fn(), list: vi.fn(), summary: vi.fn() }));
vi.mock('../src/server/auth', () => ({ getAuthFromRequest: mocks.auth }));
vi.mock('../src/server/ai/usageQuery', () => ({ listAiUsage: mocks.list, summarizeAiUsage: mocks.summary }));
import { GET } from '../src/app/api/ai/usage/route';
const request = () => new NextRequest('http://localhost/api/ai/usage');
describe('AI usage route authorization', () => {
  beforeEach(() => vi.resetAllMocks());
  it('rejects unauthenticated access without querying private usage', async () => {
    mocks.auth.mockReturnValue(null);
    expect((await GET(request())).status).toBe(401);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.summary).not.toHaveBeenCalled();
  });
  it.each(['member', 'bp_viewer'])('rejects role %s before querying usage', async role => {
    mocks.auth.mockReturnValue({ user: { role } });
    expect((await GET(request())).status).toBe(403);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.summary).not.toHaveBeenCalled();
  });
  it.each(['lead', 'admin'])('returns stored usage for role %s', async role => {
    mocks.auth.mockReturnValue({ user: { role } });
    mocks.list.mockReturnValue([{ endpoint: 'test', status: 'success' }]);
    mocks.summary.mockReturnValue({ total: 1, errors: 0 });
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ summary: { total: 1, errors: 0 }, usage: [{ endpoint: 'test', status: 'success' }] });
    expect(mocks.list).toHaveBeenCalledWith(100);
  });
});
