# Design — 知识库数据源接入 fde-agent 仓库

## 现状

- `knowledge_layers` 表（10 层，每层 2~3 条种子数据）通过 `getWorkspaceSnapshot()` 返回给前端。
- `KnowledgeBaseView` 只读 `knowledgeLayers`，无真实代码仓/知识文件内容。
- `POST /api/workspace/commit` 是全量集合覆盖式写入，不适合作为仓库同步入口。
- 现有 GitLab 访问：Git 凭据（osxkeychain PAT）可用，API `GET /projects/ai%2Ffde-agent` 可用。
- fde-agent 仓库：6 大类 / 10 子目录，442 个 Markdown 文件，frontmatter 含 `密级`/`责任人`/`最后更新`。

## 架构

```
FDE-ds UI (KnowledgeBaseView)
   │ GET /api/workspace  ← knowledgeLayers (SQLite)
   │ POST /api/knowledge ──┐
   │ POST /api/knowledge/sync │
   ▼                         ▼
Next Route Handlers ──── src/server/knowledge/gitlabClient.ts  (GitLab API v4)
                         src/server/knowledge/knowledgeSync.ts (目录映射 + Markdown 解析 + 写库 + 写入仓库)
                         src/server/knowledge/repository.ts    (层映射常量)
   │
   ▼
SQLite knowledge_layers (items_json 更新；保留表结构)
```

## GitLab 客户端

`src/server/knowledge/gitlabClient.ts`：
- 配置：`GITLAB_BASE_URL`（默认 `https://git.dahuangf.com`），`GITLAB_PROJECT`（默认 `ai/fde-agent`），`GITLAB_TOKEN`。
- `GitLabKnowledgeClient`：
  - `listTree(ref)`：`GET /api/v4/projects/:id/repository/tree?recursive=true&per_page=100&page=n` 分页拉全
  - `getFile(path, ref)`：`GET /api/v4/projects/:id/repository/files/:encoded?ref=`
  - `createFile(path, branch, content, message)` / `updateFile(...)`：`POST/PUT .../repository/files/:encoded`
  - `getBranch(name)`、`createBranch(name, ref)` 用于写分支
- Token 从 `GITLAB_TOKEN` 取；未配置时 `knowledgeSync` 返回 `{status:'skipped', reason:'GITLAB_TOKEN 未配置'}`，保留现有 DB 数据。
- 测试通过注入 `fetch` 或整对象 mock。

## 目录 → 层映射（与 workspaceConfig / 检查.py 对齐）

| fde-agent 目录 | layer id | 分类 |
|---|---|---|
| 业务/制度规范 | norms | 业务 |
| 业务/方案模板 | templates | 业务 |
| 方法论/博客 | blogs | 方法论 |
| Agent&skill/技能 | skills | Agent&skill |
| Agent&skill/AI 行业动态 | ai-trends | Agent&skill |
| 工程资产/技术资料 | tech-docs | 工程资产 |
| 工程资产/工具 | tools | 工程资产 |
| 工程资产/代码仓 | repos | 工程资产 |
| 案例库/项目案例 | cases | 案例库 |
| 学习库/培训材料 | training | 学习库 |

## Markdown 解析

`src/server/knowledge/markdown.ts`：
- 解析 frontmatter（`密级`、`责任人`、`最后更新`）。
- 标题：第一个 `# ` H1；无则文件名去 `.md`。
- 摘要：首个非标题、非引用、非表格的正文段落，截断 120 字。
- `extractKnowledgeDoc(path, content, updatedAt, repoBaseUrl)` → `{ title, summary, updatedAt, path, url, authorName }`。

每层 `items` 结构保持 `KnowledgeTowerItem` 兼容，新增可选字段：
```ts
path?: string;
url?: string;      // GitLab 仓库中文件链接
source?: 'fde-agent';
```
（`KnowledgeTowerItem` 定义在 `src/types/fde.ts`，需要加字段；更新 `KnowledgeBaseView` 预览加「在仓库中查看」链接。）

## 同步流程（`syncKnowledgeFromGitLab(db, client)`）

1. `listTree('main')` 获取全部 blob 路径。
2. 按层目录前缀过滤 `.md` 文件。
3. 逐个 `getFile(path)`（并发限制 4）解析内容。
4. 组装每层 `KnowledgeTowerLayer`：保留 DB 原有层元数据（name/subtitle/颜色/accessFrequency/minTargetItems），只替换 `items`。
5. 事务内用现有 `writeKnowledgeLayers` 写回 SQLite。
6. 记录 `knowledge_sync_state`（复用单行状态表模式，或写入 `app_meta` 的 `knowledge_sync_state` JSON；选择 `app_meta` 避免新增表与质量基线问题）。状态字段：`last_run_at`、`last_status`、`last_error`、`file_count`、`repo_ref`。
7. 失败时返回错误且不改 DB。

并发保护：进程内 `__fdeKnowledgeSyncRunning` 标记，类似钉钉同步器。

## API

- `GET /api/knowledge/sync`：返回状态（登录用户）。
- `POST /api/knowledge/sync`：立即同步（lead/admin）。
- `POST /api/knowledge`：新建知识文档（lead/admin/member）：
  - 入参 `{ layerId, title, summary, authorMemberId, sourceProjectId? }`。
  - 校验 `layerId` 白名单、`title` 非空、防路径穿越（`/`、`..`、特殊字符）。
  - 生成 Markdown 带 frontmatter（密级 L2 公司内、责任人 name、最后更新今天）。
  - 路径：`<layer 目录>/<sanitized-title>.md`；若同名存在（API 读回）则追加时间戳后缀。
  - 使用 token 写 `main`（`POST /repository/files/:path`，branch=main, commit_message=`知识库：新增 <title>`）；冲突/失败返回 502 中文错误。
  - 写入成功后触发同步（或仅更新 DB 局部条目），返回 `{ ok, path, url, synced }`。
  - 前端新建弹窗改为调用该 API，成功后刷新 workspace。
- 前端 `KnowledgeBaseView` 增加「从 GitLab 同步」按钮（lead/admin）与最近同步状态条；列表项显示仓库路径链接。
- 去掉客户端 `handleAddKnowledgeTowerItem` 对 knowledgeLayers 的直接本地修改（改用 API 后刷新），保留 `onAddKnowledgeItem` 接口但由 App 改为 async 调 API。或者保留 props，由 App 内部切换实现。

## 首次/定时同步

- `src/instrumentation.ts` 已启动钉钉 scheduler；加 `startKnowledgeSyncScheduler()`：服务启动后延迟 5 秒同步一次；之后每 30 分钟定时同步（`FDE_KNOWLEDGE_SYNC_ENABLED=false` 可关闭，`FDE_KNOWLEDGE_SYNC_INTERVAL_MINUTES` 可调）。
- 若 `GITLAB_TOKEN` 未配置，跳过且不报错。
- 同步会覆盖 `knowledge_layers` 的 items（保持种子层元数据如 name/颜色来自数据库，若 DB 无层则跳过该层）。

## 数据流风险

- 客户端 `useWorkspacePersistence` 在打开 workspace 后会比较集合差异；因为同步在后端改 DB，客户端需刷新（useKnowledgeSync 或 GET /api/workspace）。在知识页增加刷新按钮；同步成功后前端立即重新拉取 workspace。
- `handleAddKnowledgeTowerItem` 目前在客户端改 `knowledgeLayers` 并随即通过 workspace/commit 提交；改为 API 后必须避免客户端再提交旧 `knowledgeLayers` 覆盖服务端同步结果。方案：App 中移除对 `knowledgeLayers` 的本地变更，改为调用 `apiClient.addKnowledgeDoc()` 成功后 `applyWorkspaceSnapshot`。

## 测试

- `tests/knowledge-gitlab.test.ts`：Markdown 解析（frontmatter、标题、摘要）、层目录映射、同步（mock GitLab client）、写库结果、写文件 API 路径校验。
- 测试用临时 SQLite，不触碰 `data/fde.db`。
- API 路由测试：未登录 401、非 lead/admin 403、成功 200（mock）。

## 文档更新

- `.env.example` 增加 `GITLAB_TOKEN`、`GITLAB_BASE_URL`、`GITLAB_KNOWLEDGE_PROJECT`、`FDE_KNOWLEDGE_SYNC_ENABLED`。
- `docs/api.md` 加知识接口；`docs/database.md` 说明 knowledge_layers 来自 fde-agent。
