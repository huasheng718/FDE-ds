export class GitHubClient {
  constructor(private readonly token: string, private readonly baseUrl = process.env.GITHUB_API_BASE_URL || 'https://api.github.com') {}
  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { ...init, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) }, signal: AbortSignal.timeout(15000) });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(`GITHUB_${response.status}:${data?.message || 'request failed'}`);
    return data as T;
  }
  async validateRepository(owner: string, repo: string) { return this.request(`/repos/${owner}/${repo}`); }
  async getBranch(owner: string, repo: string, branch: string) { return this.request(`/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`); }
  async createBranch(owner: string, repo: string, branch: string, sha: string) { return this.request(`/repos/${owner}/${repo}/git/refs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }) }); }
  async createPullRequest(owner: string, repo: string, head: string, base: string, title: string, body: string) { return this.request(`/repos/${owner}/${repo}/pulls`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ head, base, title, body }) }); }
  async getContent(owner: string, repo: string, filePath: string, ref: string) { return this.request(`/repos/${owner}/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`); }
  async putContent(owner: string, repo: string, filePath: string, message: string, content: string, branch: string, sha?: string) { return this.request(`/repos/${owner}/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, content: Buffer.from(content).toString('base64'), branch, ...(sha ? { sha } : {}) }) }); }
  async getPullRequest(owner: string, repo: string, number: number) { return this.request(`/repos/${owner}/${repo}/pulls/${number}`); }
  async mergePullRequest(owner: string, repo: string, number: number, method = 'squash') { return this.request(`/repos/${owner}/${repo}/pulls/${number}/merge`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merge_method: method }) }); }
}

export function getGitHubClient(): GitHubClient | null { const token = process.env.GITHUB_TOKEN?.trim(); return token ? new GitHubClient(token) : null; }
