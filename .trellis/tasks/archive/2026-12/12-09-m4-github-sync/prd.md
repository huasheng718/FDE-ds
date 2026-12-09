# M4 真实 GitHub 代码仓同步

## Goal

把 Issue 工作台的「Mock Repository Sync Console」替换为真实 GitHub 操作：创建分支、提交、Push、创建 PR、查询状态、合并，并把状态与审计持久化到 SQLite。

## Background

当前实现全部是前端模拟：
- `src/components/IssueWorkbenchView.tsx:708` 标注 `data-testid="mock-repo-console"`。
- 按钮 `mock-push-branch-btn` / `mock-open-pr-btn` / `mock-merge-pr-btn` 只改本地 state。
- `src/App.tsx:2500-2610` 用 `Math.random()` 生成 `mockCommitSha`、`mockPrNumber`。
- `src/server/db.ts:373-374` 有 `mock_commit_sha`、`mock_pr_number` 列。
- 仓库地址配置在 `userSettings.defaultRepoUrl` 与 `DEFAULT_REPO_URL`。

## Requirements

### R1 GitHub 服务端客户端
- 目录 `src/server/integrations/github/`：`client.ts`（fetch 封装 + 重试 + 错误映射）、`repositories.ts`、`branches.ts`、`commits.ts`、`pullRequests.ts`。
- 认证：优先 GitHub App（`GITHUB_APP_ID` + `GITHUB_PRIVATE_KEY`），MVP 支持 Personal Access Token（`GITHUB_TOKEN`）。
- 配置校验：未配置时相关 API 返回 503 并提示「未配置 GitHub 凭据」，界面显示禁用态而非报错。

### R2 同步状态机
- 状态：`local_draft → branch_created → pushed → pr_opened → reviewing → approved → merged`，失败分支 `failed`。
- 每次状态变更写入 `issue_sync_events`(id, issue_id, action, from_status, to_status, external_id, external_url, actor, created_at, error)。

### R3 服务端 API
- `POST /api/issues/[id]/branch`：创建分支。
- `POST /api/issues/[id]/commit`：提交文件变更（patch 内容 + 目标文件路径）。
- `POST /api/issues/[id]/pull-request`：创建 PR。
- `GET  /api/issues/[id]/sync`：查询最新状态与 PR 状态。
- `POST /api/issues/[id]/merge`：合并 PR（仅 lead/admin）。
- `GET  /api/repositories/validate`：校验仓库可访问。

### R4 权限
- member/bp_viewer：创建分支、提交、创建 PR。
- lead/admin：额外可合并、可修改仓库配置。
- 所有操作校验当前用户对 Issue 的可见性与角色。

### R5 前端替换
- 移除 `mock-*` testid 与随机数生成。
- 同步面板显示真实 branch/SHA/PR 号/PR URL/状态与最近事件列表。
- 未配置 GitHub 时显示「配置 GitHub 后才能推送」引导。

### R6 数据迁移
- 迁移 `004_issue_sync.sql`：新增 `issue_sync_events` 表；为 `issues` 增加 `real_commit_sha`、`real_pr_number`、`real_pr_url`；保留旧 mock 列但停止写入。

## Acceptance Criteria

- [ ] 配置测试仓库与 PAT 后，从 Issue 创建分支成功，GitHub 上可看到分支。
- [ ] 提交 patch 后分支出现对应 commit。
- [ ] 创建 PR 后界面显示真实 PR 号与链接，GitHub 上可见。
- [ ] PR 合并后 Issue 状态变为 merged，事件流完整。
- [ ] 未配置凭据时相关按钮禁用并提示，应用其余功能正常。
- [ ] GitHub API 401/403/404/422/5xx 均映射为可读中文错误，且记录事件。
- [ ] 重复提交同一操作幂等（已有分支/PR 时复用而非报错）。
- [ ] 仅 lead/admin 能合并，member 调用返回 403。
- [ ] 所有同步操作出现在审计事件表中，包含 actor 与时间。

## Out of Scope

- 不支持 GitLab/Gitee（后续按接口抽象扩展）。
- 不在服务端执行 git 命令（纯 API 驱动）。
- 不做 PR 代码评审流程（仅状态同步）。

## Notes

- MVP 用 PAT 是为了快速可用；GitHub App 更安全，生产推荐。
- Token 只能服务端读取，绝不返回前端。
- 建议先用一个公开测试仓库做端到端验证。