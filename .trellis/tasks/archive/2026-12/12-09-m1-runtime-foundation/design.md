# M1 技术设计：运行基础固化

## 1. 种子数据文件

- 来源：`git show 9d4bebd:src/data/initialFdeState.ts`。
- 校验：`git show 9d4bebd:src/data/initialFdeState.ts | sha256sum` 与工作区文件一致。
- 导入面：`src/server/db.ts`、`src/server/auth.ts` 引用的 18 个常量（DEFAULT_USER_SETTINGS、INITIAL_*、MOCK_AUTH_ACCOUNTS）均由该文件导出，已核对无缺。
- 提交策略：单文件提交，commit 说明误删背景，避免后续再次被迁移提交删除。

## 2. 运行时自检脚本 `scripts/check-runtime.mjs`

```js
#!/usr/bin/env node
// 1) Node 版本 >= 22
// 2) 尝试 new DatabaseSync(':memory:') 验证 node:sqlite
// 3) 验证 data/ 目录存在且可写（mkdir -p + fs.access W_OK）
// 失败时 exit 1 并输出中文可读错误
```

- 不引入额外依赖，纯 ESM。
- `package.json`：`"predev": "node scripts/check-runtime.mjs"`、`"prebuild": "node scripts/check-runtime.mjs"`。

## 3. `.nvmrc` 与 engines

- `.nvmrc` = `24`。
- `engines.node` = `>=22.0.0`（Node 22 已足够，24 为推荐）。

## 4. `.gitignore` 增量

```gitignore
.memsearch/
*.tsbuildinfo
.next/
AGENTS.md
data/*.db
data/*.db-shm
data/*.db-wal
```

`.claude/`、`.cursor/`、`.trellis/` 是 Trellis 生成物，是否提交由团队决定：Trellis 官方建议提交 `.trellis/` 共享规范，平台目录（.claude/.cursor）可提交也可忽略；本项目默认提交 `.trellis/`，忽略 `.claude/`、`.cursor/`。

## 5. 启动方式

- 推荐：`npm run dev`（Node 24）。
- `bun run dev` 会因 `node:sqlite` 不可用而失败，README 明确说明。

## 6. 验证矩阵

| 场景 | 期望 |
|---|---|
| Node 20 运行 check-runtime | 失败，提示需要 Node >= 22 |
| Node 22/24 运行 check-runtime | 通过 |
| 干净克隆后 lint | 通过 |
| 干净克隆后 build | 通过 |
| start 后 /api/health | 200 {"ok":true} |
| git status | 无生成物噪声 |