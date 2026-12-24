# 架构概览

- `src/app`：Next.js 页面与 API Route。
- `src/components`：工作台 UI。
- `src/server`：认证、SQLite、AI 与外部服务。
  - `db.ts`：连接、建表与工作区快照
  - `loginRateLimit.ts`：登录失败进程内限流
  - `repositories/`：领域读写（含 `issuesRepository`）
  - `audit.ts`：Issue 同步审计事件
  - `ai/`：OpenCode CLI 封装、限流与用量
  - `integrations/github/`：GitHub API 与仓库解析
  - `knowledge/`：fde-agent GitLab 仓库同步、知识文档解析与写回
  - `dingtalk/`：钉钉群日报同步与调度
- `src/app/hooks/`：前端状态与持久化 Hook（含 `useWorkspacePersistence`）
- `src/utils`：前端 API 客户端与领域工具。

请求路径：浏览器 → Next API Route → auth/db/integration → SQLite 或外部服务。