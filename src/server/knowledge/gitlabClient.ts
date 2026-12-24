export interface GitLabTreeEntry {
  path: string;
  type: 'blob' | 'tree';
  name: string;
}

export interface GitLabFileResponse {
  file_name: string;
  file_path: string;
  content: string;
  encoding: string;
  last_commit_id?: string;
}

export interface GitLabCommitRef {
  id: string;
  message: string;
  authored_date?: string;
}

export interface GitLabProject {
  id: number;
  path_with_namespace: string;
  default_branch: string;
  web_url: string;
}

export interface GitLabFileCommit {
  id: string;
  authorName: string;
  authorEmail?: string;
  createdAt?: string;
  title?: string;
}

export interface GitLabRepositoryClient {
  listTree(ref: string): Promise<GitLabTreeEntry[]>;
  getFile(repoPath: string, ref: string): Promise<GitLabFileResponse>;
  /** 文件最近一次提交的作者信息，用于把仓库提交人映射为文档贡献人。 */
  getFileLastCommit?(repoPath: string, ref: string): Promise<GitLabFileCommit | null>;
  createFile(params: {
    path: string;
    branch: string;
    content: string;
    commitMessage: string;
  }): Promise<unknown>;
  updateFile(params: {
    path: string;
    branch: string;
    content: string;
    commitMessage: string;
  }): Promise<unknown>;
}

export interface GitLabClientOptions {
  baseUrl?: string;
  project?: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = 'https://git.dahuangf.com';
const DEFAULT_PROJECT = 'ai/fde-agent';

function encodeProject(project: string): string {
  return encodeURIComponent(project);
}

function encodeFilePath(repoPath: string): string {
  return encodeURIComponent(repoPath);
}

export class GitLabKnowledgeClient implements GitLabRepositoryClient {
  readonly baseUrl: string;
  readonly project: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GitLabClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? process.env.GITLAB_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.project = options.project ?? process.env.GITLAB_KNOWLEDGE_PROJECT ?? DEFAULT_PROJECT;
    this.token = options.token ?? process.env.GITLAB_TOKEN ?? '';
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}/api/v4${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'PRIVATE-TOKEN': this.token,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(20000),
    });
    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      const message =
        (data && typeof data === 'object' && 'message' in data && String((data as { message: unknown }).message)) ||
        (typeof data === 'string' ? data : '') ||
        `request failed (${response.status})`;
      throw new Error(`GITLAB_${response.status}:${message}`);
    }
    return data as T;
  }

  async listTree(ref: string): Promise<GitLabTreeEntry[]> {
    const entries: GitLabTreeEntry[] = [];
    let page = 1;
    for (;;) {
      const batch = await this.request<GitLabTreeEntry[]>(
        `/projects/${encodeProject(this.project)}/repository/tree?recursive=true&per_page=100&page=${page}&ref=${encodeURIComponent(ref)}`,
      );
      if (!Array.isArray(batch) || batch.length === 0) break;
      entries.push(...batch);
      if (batch.length < 100) break;
      page += 1;
    }
    return entries;
  }

  async getFile(repoPath: string, ref: string): Promise<GitLabFileResponse> {
    const encoded = encodeFilePath(repoPath);
    return this.request<GitLabFileResponse>(
      `/projects/${encodeProject(this.project)}/repository/files/${encoded}?ref=${encodeURIComponent(ref)}`,
    );
  }

  async getFileLastCommit(repoPath: string, ref: string): Promise<GitLabFileCommit | null> {
    const encoded = encodeFilePath(repoPath);
    const commits = await this.request<Array<{
      id: string;
      author_name?: string;
      author_email?: string;
      authored_date?: string;
      title?: string;
    }>>(
      `/projects/${encodeProject(this.project)}/repository/commits?path=${encoded}&ref=${encodeURIComponent(ref)}&per_page=1`,
    );
    const commit = Array.isArray(commits) ? commits[0] : undefined;
    if (!commit) return null;
    return {
      id: commit.id,
      authorName: commit.author_name ?? '',
      authorEmail: commit.author_email,
      createdAt: commit.authored_date,
      title: commit.title,
    };
  }

  async createFile(params: {
    path: string;
    branch: string;
    content: string;
    commitMessage: string;
  }): Promise<unknown> {
    return this.request<unknown>(
      `/projects/${encodeProject(this.project)}/repository/files/${encodeFilePath(params.path)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          branch: params.branch,
          content: params.content,
          commit_message: params.commitMessage,
          encoding: 'text',
        }),
      },
    );
  }

  async updateFile(params: {
    path: string;
    branch: string;
    content: string;
    commitMessage: string;
  }): Promise<unknown> {
    return this.request<unknown>(
      `/projects/${encodeProject(this.project)}/repository/files/${encodeFilePath(params.path)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          branch: params.branch,
          content: params.content,
          commit_message: params.commitMessage,
          encoding: 'text',
        }),
      },
    );
  }
}

export function isGitLabKnowledgeConfigured(): boolean {
  return Boolean(process.env.GITLAB_TOKEN?.trim());
}

export function getGitLabKnowledgeClient(): GitLabKnowledgeClient {
  return new GitLabKnowledgeClient();
}

/** 解码 GitLab 文件内容（支持 base64 与纯文本两种编码）。 */
export function decodeGitLabFileContent(file: GitLabFileResponse): string {
  if (!file) return '';
  if (file.encoding === 'base64') {
    return Buffer.from(file.content ?? '', 'base64').toString('utf8');
  }
  return file.content ?? '';
}
