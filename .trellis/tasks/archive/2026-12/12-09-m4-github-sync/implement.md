# M4 实施计划

## S1 客户端与配置（1.5d）
1. env 与 `.env.example`。
2. `client.ts` + 错误映射 + 重试。
3. `repositories.ts` 解析与 validate。
4. 单测：错误映射、幂等、超时。

## S2 分支与提交（1.5d）
1. `branches.ts`（get/create）。
2. `commits.ts`（putFile，支持 patch 文本写入目标文件）。
3. `POST /api/issues/[id]/branch`、`/commit`。
4. 权限与事件写入。

## S3 PR 与合并（1.5d）
1. `pullRequests.ts`（create/get/merge）。
2. `/pull-request`、`/sync`、`/merge`。
3. 状态机校验。

## S4 前端替换（1.5d）
1. 改 `IssueWorkbenchView` 同步面板。
2. 移除 `mock-*` testid 与 `Math.random()`。
3. 事件流 UI。
4. 未配置态。

## S5 迁移与数据（0.5d）
1. `004_issue_sync.sql`。
2. 服务端 mapper 更新。

## S6 端到端验证（1d）
1. 用公开测试仓库跑完整链路：branch → commit → PR → merge。
2. 断言 GitHub 侧真实存在。
3. 测试 401/404/422 分支。

## 依赖关系
- 依赖 M1（运行）、M2（认证）、M3（测试）。
- 与 M5 并行时注意都在改 `src/server/`，需协调。

## 风险
- PAT 泄密：仅服务端、日志脱敏、文档提醒用最小权限 token。
- GitHub 限流：客户端缓存 repo/branch 查询 60s。
- 真实仓库测试可能污染：使用专用沙盒仓库。