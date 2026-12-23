# M7 实施计划

## S1 App.tsx hooks 抽取（2d）
1. 抽 `useAuthSession`。
2. 抽 `useWorkspaceStore` + `useWorkspacePersistence`。
3. 抽 `useNotifications` / `useViewRouter`。

## S2 App.tsx handlers 抽取（2d）
1. issues → handlers。
2. goals / requirements / tasks / members。

## S3 db.ts 拆分（2d）
1. repositories 逐个建立并迁移查询。
2. db.ts 收敛为连接 + 迁移。

## S4 种子数据拆分（1d）
1. 按领域拆文件并聚合导出。

## S5 错误与加载统一（1.5d）
1. shared/errors。
2. route 统一 handleApiError。
3. 前端 AsyncState。

## S6 清理 Mock（0.5d）
1. M4 完成后删除 mock 字段与 testid。

## 依赖关系
- 强依赖 M3（测试）。
- 清理 Mock 依赖 M4 完成。

## 风险
- 大文件移动易引入导入错误：每步跑 lint+build+test。
- 保持行为不变是硬约束，不夹带功能修改。