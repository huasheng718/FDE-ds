# 按工程宪法执行体检优化

## Goal

在不新增产品功能、不改变现有业务行为的前提下，按最新工程宪法把 2026-12-18 体检中仍存在的问题收敛为几批小、可验证、可回滚的改动：让质量与健康检查可信，清理无用依赖与过时文档，补齐 trellis 规范，并用棘轮阻止大文件继续增长。

## Baseline (2026-12-18, HEAD d2ff2a1)

- 实施前重新采集：`npm test` 37 个文件 / 114 用例通过；`npm run lint`、`npm run build`、`npm run test:e2e` 由 12-18 任务记录通过。Phase A 完成后为 37 个文件 / 118 用例通过。
- `npm run quality:check` 失败：29 个文件超过 500 行，合计 38,709 行，占 `src` 67,756 行的 57.1%。
- `scripts/healthcheck.mjs` 只判断 `res.ok`，200 HTML 也会被判为健康；Dockerfile 已有 HEALTHCHECK（与部署文档一致）。
- 只断言本地构造数据的测试：`tests/health.test.ts`、`tests/ai-usage-query.test.ts`、`tests/audit.test.ts`、`tests/workspace-persistence-hook.test.ts`。
- 项目代码零直接引用的依赖：`@google/genai`、`dotenv`、`express`、`react-is`、`@types/express`。
- BoardUI 颜色扫描：31 个 `.tsx` 文件中有 501 处 raw palette class、477 处 hex 颜色。
- `.trellis/spec` 前后端 11 个规范文件中 9 个仍是模板占位，2 个 index 为 "To fill"。
- `docs/api.md` 只列出 19 个接口，实际有 29 个 `route.ts`。
- 以上为 HEAD `d2ff2a1` 的基线；执行前如 HEAD 或工作区有并行改动，先重新采集基线再开始。

## Requirements

- R1 健康检查脚本校验 JSON 契约：`ok === true` 且 `engine === 'sqlite'`；非 JSON 或字段不符时非零退出并说明原因；补测试；确认 Dockerfile 的 HEALTHCHECK 与部署文档一致。
- R2 清除空转测试：删除或改写只断言本地构造数据的测试；`tests/api-health.test.ts` 使用临时 SQLite，不读写 `data/fde.db`；`quality-inventory` 测试并入统一的 `npm test`。
- R3 建立质量棘轮：新增 `scripts/quality-baseline.json` 记录 29 个超限文件的当前行数；`npm run quality:check` 在“新增超 500 行文件”或“基线文件行数增长”时失败；CI 强制执行。
- R4 清理零引用依赖（含 `@types/express`）并更新锁文件；包名由 `react-example` 改为 `fde-ds`；构建与测试保持通过。
- R5 同步文档：`docs/testing.md`、`docs/api.md`、`docs/deployment.md` 与实际测试入口、路由、Dockerfile 一致；只写当前真实行为。
- R6 补齐 `.trellis/spec` 前后端 9 个占位文件和 2 个 index，只写项目现有、已验证的约定。
- R7 明确 BoardUI 颜色规则对 3D/插画/BoardUI 内置源组件的例外边界；业务 UI 的 raw palette/hex 小批迁移到语义 token，并做浏览器浅色/深色验证；场景与插画不做无需求重写。
- R8 本期不对 29 个超限文件做一次性拆分，只阻止增长；如需拆分某个文件（如 `src/App.tsx`），另立 trellis 任务先写方案与验收。
- R9 所有改动分小批提交，每批可独立回滚；不改变现有业务行为、认证/权限语义与视觉设计。

## Acceptance Criteria

- [x] `npm run check:runtime`、`npm run lint`、`npm test`、`npm run build` 通过
- [x] `npm run test:e2e` 通过；若环境无浏览器，记录限制并以 CI 结果为准
- [x] `npm run quality:check` 通过当前基线；新增或增长超限文件时失败
- [x] `node scripts/healthcheck.mjs` 对真实 `/api/health` 退出 0，对 200 HTML 与 `{ ok: false }` 退出 1
- [x] `npm test` 中不再有只断言本地构造数据的测试；`tests/api-health.test.ts` 不触碰 `data/fde.db`
- [x] 依赖清理后 `npm test`、`npm run build` 通过，`npm ls --depth=0` 无 invalid
- [x] `.trellis/spec` 前后端 index 和规范文件无 "To fill" / "To be filled" 占位
- [x] 文档与实现一致（测试入口、API 路由、Dockerfile HEALTHCHECK）
- [x] 视觉例外清单已记录；非例外 UI 不新增 raw palette/hex，改动页面通过浏览器浅/深色验证（BoardUI 未挂载组件仅做类型/构建/静态扫描验证，见 implement.md）
- [x] 未验证项在交付说明中明确列出

## Open Decisions

- D1 已确认：质量棘轮方案（现有超限文件只能缩小不能增长，新增超限直接失败），本期不强行拆分到 500 行以下。
- D2 已确认并在实施时登记完整边界：`src/components/IsometricCockpitStage.tsx`、`src/components/stage/**`、插画组件（`MoleCharacterSvg`、`AgentBeeSvg`、`GroundTracksSvg`、`plan-art-flame`）、`src/components/base/**`、品牌标识（`settings-billing-parts.tsx`）及持久化头像色值（`PersonalSettingsModal.tsx`、`App.tsx` 的 `avatarColor`）。详见 `.trellis/spec/frontend/component-guidelines.md`。
- D3 已确认并执行：Phase A（R1–R5）与 Phase B（R6–R7）均已完成；Phase C 另行立项。
