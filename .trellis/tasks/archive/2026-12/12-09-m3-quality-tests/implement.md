# M3 实施计划

## S1 框架接入（0.5d）
1. `npm i -D vitest @vitest/coverage-v8 @playwright/test`。
2. 写 `vitest.config.ts`、`playwright.config.ts`。
3. `package.json` 增加 4 个脚本。

## S2 测试基础设施（1d）
1. `tests/setup.ts`：临时 db、清理单例、helper 导出。
2. `tests/helpers/auth.ts`：bootstrap + login 返回 token。
3. 验证一个最小 smoke test 可跑。

## S3 服务端测试（1.5d）
1. auth.test.ts：bootstrap 幂等、登录、密码、会话。
2. db.test.ts：schema、迁移、workspace 往返。

## S4 API 测试（2d）
1. auth 路由。
2. workspace 路由 + 401 矩阵 + 409。
3. permissions 矩阵。

## S5 E2E（1d）
1. login.spec.ts。
2. workspace.spec.ts。

## S6 CI（0.5d）
1. 写 ci.yml。
2. 故意触发一次失败验证门禁生效。

## 依赖关系
- 依赖 M1、M2（认证与保存行为确定后再写测试）。
- M3 完成后，M4/M5 的改动必须带测试。

## 验收补充
- 负向验证：临时改坏 `/api/health` 的返回，跑 `npm test` 应失败，再还原。