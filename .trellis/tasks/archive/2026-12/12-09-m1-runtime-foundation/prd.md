# M1 运行基础固化

## Goal

把项目从「碰巧能跑」变成「可重复、可验证地跑」：固化 Node.js 运行时要求、把上游缺失的种子数据文件正式纳入版本控制、清理本地生成物、增加启动前环境自检。

## Background

- 服务器代码依赖 `node:sqlite`（`src/server/db.ts:4`），但 Bun 1.3 和 Node 20 均不支持，只有 Node >= 22 可用。
- 最新上游提交 `e3c779d` 迁移到 Next.js 时删除了 `src/data/initialFdeState.ts`（3343 行种子数据），当前已从历史提交 `9d4bebd` 恢复但尚未提交。
- 工作区存在 `.memsearch/`、`tsconfig.tsbuildinfo`、`data/fde.db*`、`.next/`、自动生成的 `AGENTS.md` 等本地生成物。
- 缺少 `.nvmrc`、`engines` 声明和启动自检，新环境极易用错 Node 版本后报 `No such built-in module: node:sqlite`。

## Requirements

### R1 种子数据文件纳入版本控制
- 确认 `src/data/initialFdeState.ts` 内容来自 `9d4bebd` 且与 `src/server/db.ts`、`src/server/auth.ts` 的导入完全匹配。
- 将其提交到 `main`，并在 `docs/` 或 README 记录「该文件曾被 607c21c 误删」的教训。
- 增加构建期保护：CI 中检查该文件存在。

### R2 Node.js 版本固化
- 新增 `.nvmrc`（内容 `24`）。
- `package.json` 增加 `"engines": { "node": ">=22.0.0" }`。
- 新增 `scripts/check-runtime.mjs`，校验：Node >= 22、`node:sqlite` 可加载、`data/` 可写。
- `package.json` 增加 `"predev"` 与 `"prebuild"` 钩子调用该检查（或文档明确要求手动执行）。

### R3 生成物清理
- `.gitignore` 增加：`.memsearch/`、`*.tsbuildinfo`、`data/*.db`、`data/*.db-shm`、`data/*.db-wal`、`AGENTS.md`、`.next/`、`.claude/`、`.cursor/`（Trellis 生成物另行决定）。
- 确认 `bun.lock` 的变更是有意的依赖升级，决定是否提交。

### R4 开发启动不依赖 Bun
- 由于 Bun 不支持 `node:sqlite`，README 与脚本明确用 `npm run dev` + Node 24，移除或改写 `bun run dev` 的推荐用法。

## Acceptance Criteria

- [ ] `test -f src/data/initialFdeState.ts` 在干净克隆后成立，且该文件已在 `git ls-files` 中。
- [ ] `cat .nvmrc` 输出 `24`；`node -p "require('./package.json').engines.node"` 输出 `>=22.0.0`。
- [ ] 用 Node 20 执行 `node scripts/check-runtime.mjs` 明确失败并给出可读提示；用 Node 24 执行通过。
- [ ] `git status --short` 不再显示 `.memsearch/`、`tsconfig.tsbuildinfo`、`data/*.db*` 为未跟踪文件。
- [ ] 干净克隆 → `npm install` → `npm run lint` → `npm run build` 全部通过。
- [ ] 生产构建后 `npm run start` 在端口 3000/3100 可访问首页，`/api/health` 返回 `{"ok":true}`。

## Out of Scope

- 不做认证/持久化逻辑修复（见 M2）。
- 不做 GitHub/Gemini 集成（见 M4/M5）。
- 不做大组件重构（见 M7）。

## Notes

- 参考诊断报告：Node 22.18.0 与 24.22.2 均支持 `node:sqlite`，20.19.6 与 Bun 1.3 不支持。
- 提交信息建议：`fix(build): restore initial FDE seed state and pin Node runtime`。