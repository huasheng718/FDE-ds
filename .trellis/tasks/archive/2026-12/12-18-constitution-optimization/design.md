# Design

## 1. 健康检查

- `scripts/healthcheck.mjs`：保留单文件脚本，不引入 helper；`fetch(url, { signal: AbortSignal.timeout(5000) })` → 检查 `res.ok` → 检查 `content-type` 含 `application/json` → 解析 JSON → 要求 `body.ok === true && body.engine === 'sqlite'`。失败输出一行原因到 stderr 并 `process.exit(1)`，成功打印 JSON。约 20 行。
- `tests/healthcheck-script.test.ts`：用 `node:http` 起临时端口，分别返回 200 HTML、200 `{ ok: false }`、200 合法 JSON，用异步 `execFile` 运行真实脚本并断言退出码（不能阻塞同进程的测试服务器）。
- `Dockerfile`：已有 `HEALTHCHECK ... CMD node scripts/healthcheck.mjs`，与 `docs/deployment.md` 一致，无需修改；容器内默认访问 `127.0.0.1:3000`。

## 2. 测试可信度

- 删除 `tests/health.test.ts`（与 `tests/api-health.test.ts`、E2E 重复，且不导入生产代码）。
- 删除 `tests/workspace-persistence-hook.test.ts`（`expect(120).toBeGreaterThan(0)`；有意义的 `computeWorkspaceDelta` 已由 `tests/workspace-delta.test.ts` 覆盖）。
- 改写 `tests/ai-usage-query.test.ts`：临时 `SQLITE_DB_PATH`，直接调用 `listAiUsage` / `summarizeAiUsage`，断言行映射、limit 与 total/errors 计数。
- 改写 `tests/audit.test.ts`：临时库调用 `recordIssueSyncEvent`，读回 `issue_sync_events` 断言行内容。
- `tests/api-health.test.ts`：调用路由前把 `SQLITE_DB_PATH` 指向临时目录并在结束后清理，避免触碰 `data/fde.db`。沿用 `tests/auth-account-flow.test.ts` 的临时库模式，不抽共享 helper（几行重复可接受）。
- `tests/quality-inventory.test.mjs` 改为 `tests/quality-inventory.test.ts`（Vitest），并补质量棘轮用例；移除 CI 的单独 `node --test` 步骤，`npm test` 成为唯一单测入口。
- 保留 `tests/runtime.test.ts` 与 `tests/db-backup.test.ts`（分别验证真实运行时与真实脚本）。

## 3. 质量棘轮

- `scripts/quality-baseline.json`：扁平映射 `{ "src/App.tsx": 3787, ... }`，写入当前 29 个超限文件及行数，提交入库。
- `scripts/quality-inventory.mjs`：新增纯函数 `findQualityRegressions(files, baseline, limit = 500)`，返回 `lines > limit && lines > (baseline[file] ?? limit)` 的行；不改变现有收集与排除逻辑。
- `scripts/quality-report.mjs`：`--check` 时读取 baseline，报告中加入 `regressions`，非空则退出 1；不提供“自动更新基线”命令，基线变更必须经过 review。
- CI：保留报告上传，新增 `npm run quality:check` 步骤。
- 不改 500 行阈值，不做 29 个文件的一次性拆分：它们合计 57.3% 的 `src` 行数，纯为行数拆分会制造过早抽象；棘轮先冻结增长，真正的拆分按文件另立任务。

## 4. 依赖与包名

- 从 `package.json` 删除 `@google/genai`、`dotenv`、`express`、`react-is`、`@types/express`；`npm install` 更新 `package-lock.json`。
- `name` 改为 `fde-ds`。
- `autoprefixer`、`esbuild`、`tsx` 本轮保留：它们可能服务于未脚本化的手工工具或构建链，先不扩大改动面。
- 验证顺序：`npm ls --depth=0`、`npm run lint`、`npm test`、`npm run build`。

## 5. 文档与规范

- `docs/api.md`：按现有 `src/app/api/**/route.ts` 补齐认证、账号、会话、资料与设置接口，保持“概览”语气。
- `docs/testing.md`：更新统一测试入口、质量棘轮与健康检查测试说明。
- `docs/deployment.md`：Dockerfile 已有 HEALTHCHECK，核对一致并补充脚本校验说明。
- `.trellis/spec`：9 个占位文件按实际代码与 `docs/architecture.md`、`docs/database.md`、`docs/testing.md` 填写，清空模板问题段落；2 个 index 去掉 "To fill"，只列出真实指南。不编造未存在的约定。

## 6. 视觉颜色例外

- 在 `.trellis/spec/frontend/component-guidelines.md` 记录例外边界（D2 已确认）：3D/场景与插画组件可使用字面颜色；`src/components/base/**` 为 BoardUI 内置源组件；品牌标识与持久化头像色值属于数据/品牌例外；业务 UI 一律用语义 token。
- 非例外业务 UI 逐文件迁移（`App.tsx` 背景、`PerformanceWorkbenchView.tsx`、`OkrCanvasView.tsx`、`settings-tools.tsx`、`settings-modal.tsx`、`theme-toggle.tsx`、`RealtimeChartsPanel.tsx`、`CockpitCommandMatrix.tsx`、`MembersWorkbenchView.tsx`、`InspectorPanel.tsx`、`WorkloadMatrixView.tsx`），图表/SVG 使用 `var(--color-*)` 语义 token；改后用浏览器验证浅色与深色。
- `settings-billing-parts.tsx` 保留品牌色、`PersonalSettingsModal.tsx` / `App.tsx` 保留头像色值、`plan-art-flame.tsx` 保留插画颜色，均登记为例外。

## 7. 范围边界

- 不拆大文件、不改交互布局、不改认证/权限、不引入新依赖；`App.tsx` 等文件的实质拆分另立 trellis 任务。
- 每批改动独立提交，出问题可按提交回滚。
