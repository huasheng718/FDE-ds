# 项目新增、编辑、删除、停用与归档

## Goal

按工程宪法在项目矩阵补齐项目全生命周期操作：新增、编辑；空项目可删除，非空项目只能停用；项目完成后可归档并显示标记。操作结果写入现有 workspace 持久化，保持既有项目字段、关联数据和其他模块行为不变。

## Baseline (2026-12-21, HEAD b325bfb)

- `ProjectsMatrixView.tsx`（256 行）当前只读：顶部搜索/健康状态筛选、只读表格 + 每行「驾驶舱定位」+ 右键定位菜单；无新增/编辑/删除/停用/归档。
- `FdeProject` 无生命周期字段；`projects` 表列只含既有字段；`getWorkspaceSnapshot` / `writeProjects` 逐列读写。
- 项目被这些数据引用：`tasks.projectId`、`requirements.projectId`、`workGoals.projectId`、`dailyReports.projectId`、`meetings.projectId`，以及 `memberDossiers` 的 `practicalPlan[].projectId`、`achievements[].projectId`、`crystalRecords[].projectId`。
- 本地数据库当前 7 个项目，项目间关联数据非空。
- 质量棘轮：`src/App.tsx` 当前恰好 3783 行（等于基线 3783），不能新增行；新增文件及未在基线的文件必须 ≤500 行。
- 已有共用表单版式（需求登记 / 会议纪要 / 任务编辑）为 `max-w-5xl`、`max-h-[92vh]`、两栏主区+侧卡、底部操作栏；弹窗/表单使用 BoardUI 语义 token。

## Requirements

- R1 新增：项目矩阵增加「新增项目」入口，打开与现有共用版式一致的项目弹窗；保存后生成唯一 `id`（`proj-<timestamp>`，冲突时加后缀），追加到 `projects` 并持久化。
- R2 编辑：活动项目行提供「编辑」，同一弹窗回填现有值；保存只更新用户可编辑字段，保留 `id`、`milestones`、`gridPos`、`velocityHistory`、`lifecycleStatus` 等内部字段。
- R3 可编辑字段：项目编号（必填且项目内唯一、不区分大小写）、项目名称（必填）、客户/业务方、所属矿区、矿种、团队分组、当前阶段、健康状态、项目进度（0–100）、目标进度（0–100）、风险/阻塞摘要；「更多设置」折叠收纳本月目标达成、本月目标、知识沉淀篇数、SLA 剩余天数。团队分组/阶段/健康状态使用可见按钮组，不使用下拉。
- R4 删除：仅空项目可删除；「空项目」定义为 R 引用的所有集合中没有任何 `projectId` 指向它（项目自身 `milestones` 不算关联数据）。删除前二次确认，确认后从 `projects` 移除并持久化。
- R5 停用：非空项目不提供删除，改为「停用」；确认后写入 `lifecycleStatus='disabled'`，不删除任何关联数据。空项目仍可删除，停用只针对活动且非空项目。
- R6 归档：活动项目 `progress >= 100`（达成 100% 完成）时提供「归档」；确认后写入 `lifecycleStatus='archived'`，列表显示「已归档」标记；未完成时归档不可用并给出原因提示。
- R7 生命周期状态：为 `FdeProject` 增加 `lifecycleStatus?: 'active' | 'disabled' | 'archived'`（缺省视为 `active`）；`projects` 表增加 `lifecycle_status TEXT NOT NULL DEFAULT 'active'`，`getDb()` 为旧库追加列迁移，`getWorkspaceSnapshot` / `writeProjects` 读写该列；旧项目迁移后均为 `active`。
- R8 状态约束：仅 `active` 项目可编辑、停用、归档；`disabled` / `archived` 项目不可编辑、不可停用、不可归档；只有无引用项目可删除（是否允许删除已停用/已归档的空项目见 Open Decisions）。
- R9 UI：项目矩阵顶部新增按钮；行内显示「已停用」/「已归档」徽标；操作列按状态与引用计数呈现操作（编辑、删除或停用、归档、驾驶舱定位）；删除/停用/归档使用与现有代码一致的 `window.confirm` 二次确认，并在操作后通过现有 toast 提示。空项目与非空项目必须在交互上清晰区分，不能把删除规则藏成静默失败。
- R10 持久化与兼容：不改任务/需求/目标/日报/会议/成员档案的数据结构和写入逻辑；不改变现有项目字段含义；不改动其它模块的项目下拉与驾驶舱 3D/统计（见 Open Decisions）。
- R11 质量与验证：不新增依赖；新增逻辑放在可测模块 `src/app/handlers/projects.ts`，弹窗独立为 `src/components/ProjectEditorModal.tsx`；`ProjectsMatrixView.tsx`、`ProjectEditorModal.tsx`、`projects.ts` 均不超过 500 行；`App.tsx` 保持 ≤3783 行（通过把新属性合并进已有 JSX 行，不增加行数）。补充生命周期纯函数/数据库往返测试；运行 `npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e`；隔离数据库浏览器冒烟覆盖新增、编辑、空项目删除、非空项目停用、完成后归档、状态徽标、移动端与浅/深色。
- R12 文档/规范：将项目弹窗和生命周期约定补充到 `.trellis/spec/frontend/component-guidelines.md`，必要时更新 `docs/database.md` 的 `projects` 迁移说明。

## Acceptance Criteria

- [x] 项目矩阵可新增项目，必填与唯一编号校验有效，新增后立即显示且刷新后仍在（workspace 持久化）
- [x] 可编辑活动项目并回填字段；内部字段保持不变
- [x] 空项目可删除；非空项目无删除入口/不可删除，可停用并显示「已停用」
- [x] 进度达到 100% 的活动项目可归档并显示「已归档」；未完成时归档不可用且有提示
- [x] 旧库打开自动迁移 `lifecycle_status`，既有 7 个项目默认为 `active`，无数据丢失
- [x] 其它模块与数据结构无行为回归；`App.tsx` ≤3783 行且所有改动文件 ≤500 行
- [x] `npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e` 通过
- [x] 浏览器隔离冒烟通过并记录桌面/移动端/浅深色结果与未验证项

## Open Decisions (需确认)

- D1 已确认：「空项目」= 无任务、需求、目标、日报、会议、成员档案（实践项/成果项/晶石记录）引用；项目自身里程碑不算依赖。
- D2 已确认：「项目完成」= `progress >= 100`。
- D3 已确认：停用/归档项目只在本项目矩阵打标，其它模块的项目下拉、驾驶舱、统计保持不变。
- D4 已确认：停用项目可重新启用；归档暂不可逆。
- D5 已确认：任何无引用的项目都可删除（包括已停用/已归档的空项目）。
