# M7 代码结构重构

## Goal

在功能稳定、测试就位之后，拆分超大文件、统一错误与加载状态、删除 Mock 遗留字段，降低后续维护成本。

## Background

| 文件 | 行数 |
|---|---|
| `src/App.tsx` | 4029 |
| `src/data/initialFdeState.ts` | 3343 |
| `src/components/IsometricCockpitStage.tsx` | 3294 |
| `src/components/GoalsManagementView.tsx` | 2731 |
| `src/components/OkrCanvasView.tsx` | 2463 |
| `src/components/MembersWorkbenchView.tsx` | 2461 |
| `src/server/db.ts` | 1444 |

`App.tsx` 同时承担状态、持久化、认证、通知、路由与视图编排。

## Requirements

### R1 拆分 App.tsx
- `src/app/hooks/`：`useAuthSession`、`useWorkspacePersistence`、`useNotifications`、`useViewRouter`。
- `src/app/handlers/`：issues、goals、requirements、tasks、members 的 handler 模块。
- `App.tsx` 目标 < 800 行，只做组合。

### R2 拆分 db.ts
- `src/server/repositories/`：`authRepository`、`workspaceRepository`、`issueRepository`、`settingsRepository`。
- `db.ts` 只保留连接、迁移与类型导出。

### R3 拆分种子数据
- `src/data/seed/`：accounts、projects、members、tasks、requirements、issues、goals、performance、index。
- 保持导出 API 不变（`initialFdeState.ts` 变为聚合 re-export），避免大面积改导入。

### R4 统一错误与加载
- `src/shared/errors.ts`：`AppError`、`UnauthorizedError`、`ValidationError`、`ConflictError`、`ExternalServiceError`。
- API route 统一 `handleApiError`。
- 前端统一 `AsyncState<T> = idle|loading|success|error`。

### R5 清理 Mock 遗留
- 删除 `mock_commit_sha`、`mock_pr_number` 列与类型字段（M4 完成后）。
- 删除 `data-testid="mock-*"`。
- 删除纯随机数据生成。

## Acceptance Criteria

- [ ] `App.tsx` < 800 行；`db.ts` < 300 行。
- [ ] 所有现有测试在重构后通过（重构不改行为）。
- [ ] 无循环依赖（用 `madge` 或 TS 检查）。
- [ ] `grep -r 'mockCommitSha\|mockPrNumber' src` 无结果。
- [ ] `npm run lint` 与 `npm run build` 通过。
- [ ] 每步重构单独 commit，可回滚。

## Out of Scope

- 不重写 UI 视觉。
- 不改数据模型语义。
- 不引入新状态库（除非有明确收益并单独评审）。

## Notes

- 必须等 M1-M3 完成：没有测试保护的重构是不可接受的。
- 按文件逐个拆分，每个 PR 只动一个文件，便于 review。