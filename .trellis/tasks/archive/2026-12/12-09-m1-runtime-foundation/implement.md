# M1 实施计划

## S1 校验并提交种子数据
1. `git show 9d4bebd:src/data/initialFdeState.ts | shasum -a 256` 与工作区文件比对。
2. `git add src/data/initialFdeState.ts`。
3. `git commit -m "fix(build): restore initial FDE seed state removed by Next.js migration"`。

## S2 固化 Node 版本
1. 写 `.nvmrc`（24）。
2. 改 `package.json` 增加 `engines.node >=22.0.0`。
3. 写 `scripts/check-runtime.mjs`。
4. `package.json` 增加 `predev` / `prebuild`。

## S3 清理生成物
1. 更新 `.gitignore`。
2. `git rm --cached -r .memsearch tsconfig.tsbuildinfo 2>/dev/null || true`。
3. 确认 `data/` 下 db 文件已忽略。

## S4 更新启动文档
1. README 增加「运行时要求」与「本地启动」章节（M6 会写完整 README，这里先补最小说明）。

## S5 验证
1. `PATH=<node20> node scripts/check-runtime.mjs` 应失败。
2. `PATH=<node24> node scripts/check-runtime.mjs` 应通过。
3. `npm run lint`、`npm run build` 通过。
4. `npm run start` 后 curl /api/health 通过。

## 依赖关系
- 无前置依赖。M1 是 M2-M7 的基础。
- M1 完成后可并行推进 M2 与 M3。