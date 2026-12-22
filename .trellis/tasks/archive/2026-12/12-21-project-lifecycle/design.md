# Design

## 1. 生命周期数据模型

- `src/types/fde.ts`：
  - 新增 `export type ProjectLifecycleStatus = 'active' | 'disabled' | 'archived';`
  - `FdeProject` 增加 `lifecycleStatus?: ProjectLifecycleStatus`（可选以兼容旧数据和测试夹具，缺省等价 `active`）。
- `src/server/database/schema.ts`：`projects` 建表追加 `lifecycle_status TEXT NOT NULL DEFAULT 'active'`。
- `src/server/db.ts`：
  - `getDb()` 中仿照现有 `meetings`/`issues`/`users` 迁移：读取 `PRAGMA table_info(projects)`，缺列时 `ALTER TABLE projects ADD COLUMN lifecycle_status TEXT NOT NULL DEFAULT 'active'`。
  - `getWorkspaceSnapshot` 映射 `lifecycleStatus: (r.lifecycle_status as FdeProject['lifecycleStatus']) ?? 'active'`。
- `src/server/database/writeOperations.ts`：`writeProjects` 的列清单/占位符/参数增加 `lifecycle_status`，值 `p.lifecycleStatus ?? 'active'`。
- 旧数据库升级后全部为 `active`；workspace 提交只覆写 `projects` 行，其它集合不变。

## 2. 项目业务规则（可测模块）

新增 `src/app/handlers/projects.ts`（不依赖 React）：

- `ProjectReferenceCounts = { tasks, requirements, workGoals, dailyReports, meetings, dossierRecords, total }`
- `countProjectReferences(projectId, deps)`：按 `projectId` 统计
  - `tasks`、`requirements`、`workGoals`、`dailyReports`、`meetings`
  - `memberDossiers`: `practicalPlan`、`achievements`、`crystalRecords` 中的 `projectId`
- `isProjectEmpty(counts) = counts.total === 0`
- `isProjectCompleted(project) = project.progress >= 100`
- `canEditProject(project) = lifecycle === 'active'`
- `canDeleteProject(project, counts)`: 无引用；归档/停用的空项目按 D5 确认
- `canDisableProject(project, counts)`: `active && !isProjectEmpty(counts)`
- `canArchiveProject(project)`: `active && isProjectCompleted(project)`
- `getProjectLifecycle(project)`: 缺省返回 `active`
- `ProjectDraft` 与 `DEFAULT_PROJECT_DRAFT`：`code`, `name`, `client`, `teamGroup`, `zoneName`, `mineralType`, `stage`, `progress`, `targetProgress`, `monthlyGoalPct`, `monthlyGoalTarget`, `knowledgeDocsCount`, `status`, `slaDaysLeft`, `blockerSummary`。
- `validateProjectDraft(draft, existingProjects, editingId?) -> string | null`：必填、编号唯一（不区分大小写）、数值边界。
- `buildNewProject(draft, existingProjects)`：生成唯一 `proj-<timestamp>` id、补齐默认值：
  - `stage: '方案验证'`（若未选）、`progress: 0`、`targetProgress: 100`、`monthlyGoalPct: 0`、`monthlyGoalTarget: 100`、`knowledgeDocsCount: 0`、`status: 'nominal'`、`slaDaysLeft: 30`、`blockerSummary: undefined`、`milestones: []`、`gridPos: { x: 0, y: 0 }`、`velocityHistory: []`、`lifecycleStatus: 'active'`
  - `teamGroup` / `stage` / `status` 必填（弹窗默认选中首项/建议值）。
- `applyProjectDraft(project, draft)`：只覆盖可编辑字段，保持 `id`, `milestones`, `gridPos`, `velocityHistory`, `lifecycleStatus` 不变。
- `setProjectLifecycle(project, nextStatus)` 返回更新后的项目；生命周期转换限定为 `active -> disabled`、`disabled -> active`（若 D4 确认启用）、`active -> archived`（`archived -> active` 若 D4 确认取消归档）。

不抽通用 CRUD 框架；规则函数直接供 `ProjectsMatrixView` 调用。

## 3. 项目弹窗

新增 `src/components/ProjectEditorModal.tsx`，沿用需求/会议/任务编辑共用版式：

- 壳层：`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4`、卡片 `max-w-5xl max-h-[92vh]`、头部 `px-5 py-4`、底栏 `px-5 py-3.5`、主体两栏 `lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]`。
- 主区（左）：
  - 项目名称（必填，主输入）
  - 项目编号（必填，唯一；placeholder 如 `BP-10`）
  - 客户 / 业务方
  - 风险 / 阻塞摘要（textarea）
- 侧卡（右）：
  - 团队分组（2 个可见按钮，`aria-pressed`）
  - 当前阶段（4 个可见按钮，2 列）
  - 健康状态（3 个可见按钮，中文标签）
  - 所属矿区、矿种（文本）
  - 项目进度 / 目标进度（数字 0–100，两列）
  - `<details>` 更多设置：本月目标达成、本月目标、知识沉淀（篇）、SLA 剩余天数；新建默认收起，编辑默认展开（与任务表单规则一致）。
- 表单底部：错误提示区（`role="alert"`）+ 取消 / 保存。保存前调用 `validateProjectDraft`，失败显示中文原因不关闭；成功后回调 `onSave(draft)`。
- 控件复用与任务表单一致的语义 token 类名（可在本组件内定义局部常量，避免跨文件耦合）；按钮组复用 `fieldset` + `legend` + `aria-pressed` 样式规则。
- 不引入 Markdown 编辑器；项目字段都是短文本/数字，保持简单。

## 4. 项目矩阵交互

修改 `src/components/views/ProjectsMatrixView.tsx`：

- Props 增加：`requirements`, `workGoals`, `dailyReports`, `meetings`, `memberDossiers`, `setProjects`, `notify`。
- 顶部工具条新增主按钮「新增项目」（`Plus` 图标 + 主色样式），点击打开 `ProjectEditorModal` 新建模式；保留现有搜索与健康状态筛选。
- 每行计算 `counts = countProjectReferences(proj.id, deps)`：
  - 项目名旁显示生命周期徽标：`active` 不显示；`disabled` 展示「已停用」；`archived` 展示「已归档」。使用语义 token，不引入原始色值。
  - 操作列（紧凑换行）：
    - `驾驶舱定位`（保留）
    - `编辑`：仅活动项目
    - 无引用：`删除`（`window.confirm` 后 `setProjects` 过滤，并 notify）
    - 活动且非空：`停用`（`window.confirm` 显示引用计数摘要；`setProjects` 更新 `lifecycleStatus: 'disabled'`）
    - 活动且 `progress >= 100`：`归档`（确认后 `lifecycleStatus: 'archived'`）；未完成时可显示禁用态并带 `title="项目进度达到 100% 后可归档"`。
    - 若 D4 允许：停用项目显示「启用」；归档项目显示「取消归档」。
  - 非空项目不显示「删除」，避免把删除做成语义模糊的失败操作；测试断言按钮可见性。
- 新建/编辑共用一个 `ProjectEditorModal` 实例：`editorOpen` + `editingProject: FdeProject | null`。
- 操作完成后的反馈通过 `notify` 使用 App 现有 toast；不新增全局状态。
- 明细/无项目空态保持现有逻辑。

## 5. App 接线与质量约束

- `src/App.tsx` 已为 3783 行基线，不能增加行数：将 `requirements={requirements}` 等新 props 合并写入现有 `<ProjectsMatrixView ... />` 的已有属性行（不新增 JSX 行，也不新增 import）。
- `ProjectsMatrixView.tsx` 当前 256 行，目标保持 ≤500 行；弹窗拆到 `ProjectEditorModal.tsx`（目标 250–350 行），规则放 `src/app/handlers/projects.ts`（目标 ≤150 行），均低于 500 行，不触发新超大文件；`quality:check` 需通过。
- 不使用新依赖，不修改其它模块。

## 6. 测试与验证

- 新增 `tests/project-lifecycle.test.ts`：
  - 空项目判定：任务/需求/目标/日报/会议/成员档案引用分别阻断删除；
  - 非空项目 `canDisable` 为真、`canDelete` 为假；空项目可删除；
  - 归档仅在活动且 `progress >= 100`；未完成不可归档；已归档/已停用不可编辑/停用/归档；
  - `buildNewProject` 默认字段与唯一 id；`applyProjectDraft` 保留内部字段与生命周期；
  - `validateProjectDraft` 必填、重复编号、不区分大小写、数值边界。
- 数据库持久化：复用临时 `SQLITE_DB_PATH` 模式测试 `commitWorkspaceCollections` + `getWorkspaceSnapshot` 保留 `lifecycleStatus`，并验证新 `projects` 表列默认 `active`。
- 浏览器隔离冒烟（临时库快照 + system Chrome）：
  - 项目页点击新增，填字段保存 → 列表出现且刷新后仍在；
  - 编辑活动项目并保存 → 回填/修改生效；
  - 对一个无引用测试项目删除 → 确认后消失；对现有非空项目停用 → 已停用徽标、删除不可见；
  - 编辑一个项目进度为 100 后归档 → 已归档徽标，编辑/停用/删除不可用；
  - 检查 390×844 移动端、浅/深色无布局溢出；记录结果。

## 7. 不改范围

- 不修改其它模块项目选择器、驾驶舱 3D 布局/指标统计、workspace commit 分支逻辑（除非 D3 确认需要）。
- 不改动成员档案、任务、需求、目标、日报、会议数据模型。
- 不引入新依赖、不做项目里程碑编辑器。
