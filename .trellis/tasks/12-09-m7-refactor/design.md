# M7 技术设计：结构重构

## 1. App.tsx 拆分映射

| 现有职责 | 去向 |
|---|---|
| session/bootstrap | `hooks/useAuthSession.ts` |
| workspace 状态与 commit | `hooks/useWorkspaceStore.ts` |
| 持久化 debounce/retry | `hooks/useWorkspacePersistence.ts` |
| notifications | `hooks/useNotifications.ts` |
| activeView/perspective | `hooks/useViewRouter.ts` |
| issue handlers | `handlers/issues.ts` |
| goal handlers | `handlers/goals.ts` |
| 其余领域 handlers | `handlers/<domain>.ts` |
| 根组件 | `App.tsx` 组合 |

## 2. db.ts 拆分映射

| 内容 | 去向 |
|---|---|
| 连接与 PRAGMA | `db.ts` |
| 迁移执行 | `migrations/index.ts` |
| 用户/会话 | `repositories/authRepository.ts` |
| workspace 集合 | `repositories/workspaceRepository.ts` |
| issues | `repositories/issueRepository.ts` |
| settings | `repositories/settingsRepository.ts` |
| 行映射 | 各 repository 内 |

## 3. 种子数据

`src/data/seed/index.ts` 聚合导出；`initialFdeState.ts` 保留为 re-export 转发，迁移期零导入改动。

## 4. 统一错误

```ts
export class AppError extends Error { constructor(public status: number, message: string, public code?: string) }
```

route 中 `catch (e) { return handleApiError(e) }` 统一 400/401/403/404/409/502/503。

## 5. 迁移策略

- 每个重构 PR：先加测试 → 移动代码 → 保持导出面 → 跑全量测试。
- 使用 `git mv` 保留历史。