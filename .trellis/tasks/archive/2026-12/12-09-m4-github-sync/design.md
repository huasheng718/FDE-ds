# M4 技术设计：GitHub 同步

## 1. 客户端封装

```ts
// src/server/integrations/github/client.ts
export class GitHubClient {
  constructor(private token: string, private baseUrl = 'https://api.github.com') {}
  async request<T>(path: string, init?: RequestInit): Promise<T>
  async createBranch(owner, repo, branch, fromSha)
  async getBranch(owner, repo, branch): Promise<Branch | null>
  async putFile(owner, repo, path, content, message, branch)
  async createPullRequest({ owner, repo, title, head, base, body })
  async getPullRequest(owner, repo, number)
  async mergePullRequest(owner, repo, number)
}
```

- 统一带 `Authorization: Bearer <token>`、`Accept: application/vnd.github+json`、`X-GitHub-Api-Version: 2022-11-28`。
- 超时 `AbortSignal.timeout(15000)`。
- 错误映射：401/403 → 凭据或权限；404 → 仓库/分支不存在；422 → 参数或重复；5xx → 重试 2 次（指数退避）。

## 2. 仓库解析

- Issue.repoUrl 或 `userSettings.defaultRepoUrl` → `parseRepo(url)` 得到 `{ owner, repo }`。
- 支持 `https://github.com/o/r(.git)` 与 `git@github.com:o/r.git`。

## 3. 状态机与事件表

```sql
CREATE TABLE issue_sync_events (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL,
  action TEXT NOT NULL,           -- create_branch|commit|open_pr|sync|merge
  from_status TEXT,
  to_status TEXT NOT NULL,
  external_id TEXT,               -- sha / pr number / branch
  external_url TEXT,
  actor TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);
```

状态合法性：`local_draft → branch_created → pushed → pr_opened → merged`，允许 `reviewing/approved` 由 sync 更新；非法跳转返回 409。

## 4. API 流程（以 open-pr 为例）

1. `requireUser` + 角色校验。
2. 读取 issue，校验 repoUrl。
3. 若无分支 → 创建；若无 commit → 提示先提交。
4. 创建 PR（已存在则 fetch 复用）。
5. 事务写 `issues.real_pr_number/real_pr_url` + `issue_sync_events`。
6. 返回 `{ issue, event }`。

## 5. 前端

- `IssueWorkbenchView` 的同步面板改为受控组件，数据来自 `/api/issues/[id]/sync`。
- 按钮 `disabled` 基于 `githubConfigured`（运行时由 `/api/settings` 或 `/api/health` 暴露布尔值，不含密钥）。
- 事件流列表展示最近 20 条。

## 6. 配置与安全

```env
GITHUB_TOKEN=
GITHUB_API_BASE_URL=https://api.github.com
GITHUB_APP_ID=
GITHUB_PRIVATE_KEY=
```

- 服务端启动时读取，未配置则 `getGitHubClient() → null`。
- 永不下发 token；日志脱敏。

## 7. 迁移

`004_issue_sync.sql`：新增表与列；不回填 mock 数据（`nullable`）。