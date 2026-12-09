# M3 质量与测试基础

## Goal

为项目建立可执行的自动化测试与 CI 门禁，覆盖认证、工作区、权限等核心路径，让后续 M4/M5 的大改动有回归保护。

## Background

- 当前测试文件数量为 0，`package.json` 无 `test` 脚本。
- 项目已有 14 个 API route、SQLite 数据层和复杂前端视图，任何改动都缺少回归验证。
- 现有 lint 仅 `next typegen && tsc --noEmit`，无单元/集成/E2E。

## Requirements

### R1 测试框架
- 单元/API 测试：Vitest（`vitest.config.ts`，node 环境）。
- E2E：Playwright（`playwright.config.ts`，chromium）。
- 脚本：`test`、`test:watch`、`test:coverage`、`test:e2e`。

### R2 测试隔离
- 每个测试套件使用临时 SQLite（`SQLITE_DB_PATH=/tmp/fde-test-<uuid>.db`）。
- 提供 `tests/setup.ts`：创建/清理临时库、注入种子、提供登录 helper。

### R3 服务端测试覆盖
- `tests/server/auth.test.ts`：bootstrap 幂等、登录成功/失败、密码强度、会话 revoke、密码修改。
- `tests/server/db.test.ts`：schema 初始化、迁移幂等、workspace 读写往返。
- `tests/api/auth.test.ts`：bootstrap/login/logout/session/change-password 路由状态码与响应形状。
- `tests/api/workspace.test.ts`：401 矩阵、读取、commit、reset、版本冲突 409。
- `tests/api/permissions.test.ts`：member/bp_viewer/lead/admin 的写权限差异。

### R4 E2E 关键路径
- `tests/e2e/login.spec.ts`：首次 bootstrap → 登录 → 刷新保持 → 登出。
- `tests/e2e/workspace.spec.ts`：切换视图 → 修改一条任务 → 刷新后仍在。

### R5 CI 门禁
- `.github/workflows/ci.yml`：install → lint → test → build；PR 时必跑。
- 覆盖率门槛：服务端行覆盖 >= 70%（初期），逐步提升到 80%。

## Acceptance Criteria

- [ ] `npm test` 可在干净环境运行并通过。
- [ ] `npm run test:coverage` 生成覆盖率报告，服务端核心模块 >= 70%。
- [ ] `npm run test:e2e` 通过登录与工作区两条关键路径。
- [ ] 测试之间互不污染（独立临时 db，可并行）。
- [ ] CI 在 PR 上运行 lint、test、build 并阻断失败。
- [ ] 故意破坏一个 API 时测试能失败（负向验证）。

## Out of Scope

- 不做视觉回归截图测试。
- 不做压力/性能测试。
- 不覆盖每个 UI 交互，只覆盖关键路径。

## Notes

- 测试优先服务端和 API，前端组件测试次之（jsdom 成本高、收益低）。
- E2E 使用 Next 的生产构建（`npm run build && npm run start`）以保证接近真实。