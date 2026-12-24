# Implement — 知识库数据源接入 fde-agent 仓库

## 步骤

1. `src/server/knowledge/repository.ts`：层目录映射常量（LAYER_DIRS）与路径解析、路径安全校验（sanitizeTitle/path）。
2. `src/server/knowledge/markdown.ts`：frontmatter 解析、H1/摘要提取、`toKnowledgeItems`。
3. `src/server/knowledge/gitlabClient.ts`：GitLab v4 客户端（tree/file/branch/createFile/updateFile），可注入 fetch。
4. `src/server/knowledge/knowledgeSync.ts`：`syncKnowledgeFromGitLab(db, client)`、状态读写（app_meta）、`createKnowledgeDoc`（写 repository + 刷新）。
5. `src/server/knowledge/scheduler.ts`：启动后同步 + 定时同步 + 并发保护。
6. `src/instrumentation.ts`：调用 knowledge scheduler。
7. API 路由：
   - `src/app/api/knowledge/sync/route.ts`（GET 状态 / POST 触发，lead/admin）
   - `src/app/api/knowledge/route.ts`（POST 新建文档）
8. `src/types/fde.ts`：`KnowledgeTowerItem` 增加 `path?`、`url?`；`src/utils/apiClient.ts` 增加 `syncKnowledge()`、`getKnowledgeSyncState()`、`addKnowledgeDoc()`。
9. `src/components/KnowledgeBaseView.tsx`：显示「同步」按钮/状态（由 App 传入），新建弹窗提交走异步 API；预览加仓库链接。
10. `src/App.tsx`：改用 `useKnowledgeSync` hook（新文件 `src/app/hooks/useKnowledgeSync.ts`），`handleAddKnowledgeTowerItem` 改为异步调 API 后刷新；注意 App 基线 3783 不得增长。
11. `.env.example`、`docs/api.md`、`docs/database.md` 更新。
12. 测试 `tests/knowledge-gitlab.test.ts` + `tests/knowledge-repository.test.ts`。
13. 验证：`npm run lint`、`npm test`、隔离快照 `npm run build` + `npm run test:e2e`、`npm run quality:check`。

## 注意事项

- 质量棘轮：`src/App.tsx` 必须保持 ≤3783 行；`src/components/DailyReportsView.tsx` 已 820；`src/types/fde.ts` 当前 495（不得超过 500）。
- 新文件 <500 行。
- 重复点击/并发保护。
- 真实 DB 写入：仅当 `GITLAB_TOKEN` 配置且同步成功；本地默认无 token → 保持现状并给出提示，不在本地崩坏数据。
- 上传文档前检查 `检查.py` 约束：frontmatter 必填 `密级`；文件名 NFC；无特殊字符（`/`、`\` 等不能进路径）。
