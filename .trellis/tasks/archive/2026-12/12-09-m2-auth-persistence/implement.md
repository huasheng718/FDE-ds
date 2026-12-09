# M2 实施计划

## S1 Cookie 与 env（0.5d）
1. 新增 `resolveCookieSecure`，改写 `attachSessionCookie` / `clearSessionCookie`。
2. `.env.example` 增加 `FDE_COOKIE_SECURE`、`FDE_TRUST_PROXY`。
3. 手测：HTTP 登录后刷新仍在线。

## S2 认证守卫（1d）
1. 新增 `src/server/http/authGuard.ts` 与 `UnauthorizedError`。
2. 改造 `api/workspace`、`api/workspace/commit`、`api/workspace/reset`、`api/profile`、`api/settings`、`api/auth/sessions*`、`api/auth/change-password`。
3. 验证：无凭据统一 401，有 Cookie/Bearer 均通过。

## S3 持久化可靠性（1.5d）
1. 服务端 `workspace/commit` 增加版本校验与 409。
2. 前端 `App.tsx` 增加 `persistStatus`、重试、Toast、`beforeunload`。
3. 断网/恢复手测。

## S4 迁移系统（1.5d）
1. 建 `src/server/migrations/` 与执行器。
2. 抽 `001_initial_schema.sql`，`getDb()` 调用迁移。
3. 用旧 db 文件验证升级不破坏数据。

## S5 备份脚本（0.5d）
1. 写 `scripts/db-backup.mjs`，`package.json` 加 `db:backup`。

## S6 验证
1. HTTP/HTTPS Cookie 行为。
2. 全部受保护 API 的 401 矩阵。
3. 保存失败重试与恢复。
4. 迁移幂等与旧库升级。

## 依赖关系
- 依赖 M1 完成（Node 版本与环境）。
- M3 测试任务将在 M2 后补认证/保存测试。

## 风险
- Cookie 改行为可能影响现有部署：用 `FDE_COOKIE_SECURE` 作为开关，文档说明默认 auto。
- 迁移执行失败会阻止启动：必须先在测试库验证 `001`。