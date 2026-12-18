# Implement

> 状态：Phase A、Phase B 均已执行（2026-12-18）；Phase C 另行立项。

## Phase A（已执行）

- [x] A1 加强 `scripts/healthcheck.mjs`（JSON 契约 + 5s 超时 + 非零退出），新增 `tests/healthcheck-script.test.ts`；核对 Dockerfile 已有 HEALTHCHECK。
- [x] A2 测试清理：删除 `tests/health.test.ts`、`tests/workspace-persistence-hook.test.ts`；用临时 SQLite 改写 `tests/ai-usage-query.test.ts`、`tests/audit.test.ts`；隔离 `tests/api-health.test.ts`；`tests/quality-inventory.test.mjs` 迁移到 Vitest。
- [x] A3 新增 `scripts/quality-baseline.json`，在 `quality-inventory.mjs` / `quality-report.mjs` 实现 `findQualityRegressions` 与 `--check` 行为，补测试，CI 增加 `npm run quality:check`。
- [x] A4 删除零引用依赖与 `@types/express`，包名改 `fde-ds`，更新锁文件。
- [x] A5 更新 `docs/testing.md`、`docs/api.md`，核对 `docs/deployment.md` 与 Dockerfile。

### Phase A 验证与回滚

- `npm run check:runtime`、`npm run lint`、`npm test`、`npm run build`、`npm run quality:check`
- `npm run test:e2e`（无浏览器时记录限制，以 CI 为准）
- `node scripts/healthcheck.mjs`：真实 `/api/health` 退出 0；200 HTML / `{ ok: false }` 本地桩退出 1
- `npm ls --depth=0` 无 invalid
- 回滚点：改动集中在健康检查脚本与测试、质量门禁脚本与基线、`package.json` / `package-lock.json`、文档四组，可按组 revert；未改动业务 `src` 代码。

### Phase A 验收记录（2026-12-18）

- `npm run lint`：通过
- `npm test`：37 个文件 / 118 用例通过
- `npm run build`：通过
- `npm run test:e2e`：2 个用例通过
- `npm run quality:check`：基线退出 0；把 `src/App.tsx` 基线临时改为 3782 后退出 1，已还原
- `node scripts/healthcheck.mjs`：真实服务退出 0；对 200 HTML 退出 1
- `npm ls --depth=0`：退出 0，无 invalid
- 单测未触碰 `data/fde.db`（文件修改时间仍为 2026-12-15 17:18:29）
- 未验证：Docker 镜像/容器在本机构建（未执行，按 CI 覆盖）；Phase B 待确认

## Phase B（已执行）

- [x] B1 补齐 `.trellis/spec` 前后端 9 个占位文件和 2 个 index，只写已验证的当前约定。
- [x] B2 在 `.trellis/spec/frontend/component-guidelines.md` 记录视觉例外边界，并将非例外业务 UI 的 raw palette/hex 分批迁移为语义 token。
- [x] B3 浏览器验证受影响页面的浅色与深色显示，记录结果。

### Phase B 验证与回滚

- `grep` 确认 `.trellis/spec` 无 "To fill" / "To be filled" 占位
- 扫描非例外 UI 的 raw palette/hex 数量并记录前后对比
- 受影响页面浏览器 smoke + 浅/深色检查
- 每个 UI 文件单独提交，可单独 revert

### Phase B 验收记录（2026-12-18）

- `.trellis/spec` 前后端 11 个规范/索引文件均已填写；`grep` 无 "To fill" / "To be filled" 占位。
- 颜色扫描：迁移前 31 个文件 / palette 501 / hex 477；迁移后剩余 21 个文件 / palette 482 / hex 422，全部属于已登记例外（3D/场景、插画、BoardUI base、品牌标识、头像色数据、一处说明注释）；非例外业务 UI 剩余为 0。
- 已迁移：`App.tsx` 背景、`PerformanceWorkbenchView.tsx`、`RealtimeChartsPanel.tsx`、`CockpitCommandMatrix.tsx`、`OkrCanvasView.tsx`、`settings-tools.tsx`、`settings-modal.tsx`、`theme-toggle.tsx`、`MembersWorkbenchView.tsx`、`InspectorPanel.tsx`、`WorkloadMatrixView.tsx`。
- 浏览器验证（system Chrome + Playwright，1440×900，临时 SQLite 快照与临时管理员会话）：查看驾驶舱、绩效、目标、成员页浅色/深色；无页面错误；应用背景从 `rgb(247,247,247)` 切换为深色值，图表网格/文字/OKR 节点 stroke/fill 的 CSS 变量均解析为实际颜色。
- 限制：BoardUI 派生组件（`settings-modal`、`settings-tools`、`settings-billing-parts`、`theme-toggle`、`dashboard-sidebar`）当前未被 `App.tsx` 挂载，只通过类型检查/构建/静态扫描验证；OKR 节点卡片在 headless 截图中未绘制，但 DOM 存在且颜色计算正常，本次仅改颜色未处理该渲染现象。
- 回归验证：`npm run lint`、`npm test`（37 文件 / 118 用例）、`npm run build`、`npm run test:e2e`（2 用例）、`npm run quality:check` 均通过。

## Phase C（另行立任务，不在本任务执行）

- 任何超限文件的实质拆分：另建 trellis 任务，先写方案、验收与回归验证，再改代码。
- 本任务只通过 A3 的棘轮阻止新增与增长。

## 确认点

- 执行前确认 HEAD 与工作区状态；如有并行改动，先重新采集基线。
- Phase A 范围、质量棘轮策略（D1）、依赖清理与包名变更已确认并执行。
- 视觉例外边界（D2）与 Phase B（D3）已确认并执行。
- 每批验证通过后才进入下一批。
