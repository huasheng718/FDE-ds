# M2 认证与持久化可靠性

## Goal

让登录状态、会话和数据保存在真实部署条件下可靠：HTTP 开发环境可用 Cookie 会话、所有受保护 API 走统一认证入口、工作区保存失败不再被静默吞掉、SQLite Schema 升级可重复执行。

## Background

- `src/server/auth.ts:549-568` 的 `attachSessionCookie` 在非 HTTPS 下直接 `return`，HTTP 本地部署刷新后会话丢失；前端目前主要靠内存中的 Bearer Token（`src/utils/apiClient.ts:4-12`）。
- `src/App.tsx:530`：`void apiClient.commitWorkspace(delta).catch(() => {})`，保存失败无提示、无重试、无日志，刷新后可能丢数据。
- `src/server/db.ts` 的 Schema 初始化是幂等 `CREATE TABLE IF NOT EXISTS` 与手工迁移片段，没有版本化 migrations 表。
- 认证读取分散在各 route.ts，缺少统一 `getAuthenticatedUser()` 封装。

## Requirements

### R1 Cookie 会话兼容 HTTP 开发
- `attachSessionCookie` 引入配置：`FDE_COOKIE_SECURE`（auto/true/false，默认 auto）。
- auto 模式：HTTPS 或 `x-forwarded-proto: https` 时带 `Secure`，否则不带（仅开发可用）。
- 生产环境文档要求 `FDE_COOKIE_SECURE=true` 或强制 HTTPS。
- `SameSite`：HTTPS 用 `None` 时必须有 `Secure`；HTTP 用 `Lax`。

### R2 统一认证入口
- 新增 `src/server/http/authGuard.ts`：`requireUser(req)` 返回 `AuthUser` 或抛出 401。
- 所有受保护 route.ts 改用该函数，不再各自解析 Cookie/Bearer。
- 支持两种凭据：Cookie `fde_session` 与 `Authorization: Bearer <token>`。

### R3 保存状态可视化与重试
- `apiClient.commitWorkspace` 失败时不再静默：App 维护 `persistStatus: idle|saving|saved|failed`。
- 失败：Toast 提示 + 记录 `console.error` + 指数退避重试 3 次。
- 防抖：120ms 内连续变更合并；请求携带单调递增 `version`，服务端拒绝旧版本。
- 页面卸载前若 `persistStatus === 'failed'` 或存在未提交变更，触发 `beforeunload` 提醒。

### R4 SQLite 版本化迁移
- 新增 `src/server/migrations/` 目录，文件名 `NNN_name.sql`。
- `src/server/migrations/index.ts` 读取目录、按序执行、记录到 `schema_migrations(version TEXT PRIMARY KEY, applied_at TEXT)`。
- 把现有 `CREATE TABLE IF NOT EXISTS` 作为 `001_initial_schema.sql`；后续结构变更走新迁移。
- 迁移在首次 `getDb()` 时执行，失败回滚并抛出可读错误。

### R5 数据库备份提示
- 文档与设置页说明 SQLite 文件位置（`SQLITE_DB_PATH` 或 `data/fde.db`）。
- 提供 `npm run db:backup` 脚本（复制 db + wal + shm 到 `data/backups/<timestamp>/`）。

## Acceptance Criteria

- [ ] HTTP 下 `POST /api/auth/login` 返回 `Set-Cookie`，浏览器刷新后 `/api/auth/session` 返回 `authenticated: true`。
- [ ] HTTPS（或 `x-forwarded-proto: https`）下 Cookie 带 `Secure`，HTTP 下不带。
- [ ] 所有受保护 API 在无凭据时统一返回 401 `{"error":"未登录"}`。
- [ ] `commitWorkspace` 失败时界面出现 Toast，且控制台有错误日志，重试 3 次后标记 failed。
- [ ] 关闭网络后修改页面数据，恢复网络仍能自动同步。
- [ ] 首次启动自动执行 `001_initial_schema.sql` 并写入 `schema_migrations`；重复启动不重复执行。
- [ ] 新增一个空迁移文件可被正确记录并跳过重复执行。
- [ ] `npm run db:backup` 生成含 db/wal/shm 的备份目录。

## Out of Scope

- 不引入外部认证服务（OAuth/SSO）。
- 不做多租户隔离。
- 不做前端状态库重构（见 M7）。

## Notes

- 安全底线：生产环境必须 HTTPS；文档必须显式写明 `FDE_COOKIE_SECURE=true`。
- 迁移一旦发布不可回改，只能新增。