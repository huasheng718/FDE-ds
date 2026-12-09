import { describe, expect, it, vi } from 'vitest';
import { GitHubClient, getGitHubClient } from '@/src/server/integrations/github/client';

describe('GitHubClient', () => {
  it('returns null without token', () => { const old = process.env.GITHUB_TOKEN; delete process.env.GITHUB_TOKEN; expect(getGitHubClient()).toBeNull(); if (old) process.env.GITHUB_TOKEN = old; });
  it('adds auth headers and parses successful response', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 1 }), { status: 200 }));
    const client = new GitHubClient('secret', 'https://example.test'); await expect(client.validateRepository('o', 'r')).resolves.toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe('https://example.test/repos/o/r'); const init = fetchMock.mock.calls[0][1] as RequestInit; expect((init.headers as Record<string,string>).Authorization).toBe('Bearer secret'); fetchMock.mockRestore();
  });
  it('maps GitHub errors', async () => { const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'forbidden' }), { status: 403 })); await expect(new GitHubClient('x', 'https://example.test').validateRepository('o','r')).rejects.toThrow('GITHUB_403:forbidden'); fetchMock.mockRestore(); });
});
