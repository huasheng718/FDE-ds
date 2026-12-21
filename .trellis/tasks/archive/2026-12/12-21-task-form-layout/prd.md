# 简化任务编辑器表单并对齐需求登记版式

## Goal

按工程宪法简化「新建任务 / 编辑任务」弹窗：核心字段直接可见，类型/状态/优先级改为可见按钮组，次要字段收进可展开的「更多设置」；弹窗壳层与「登记原始需求」保持一致。不改变任务字段、创建/更新载荷和现有业务行为，不动需求/项目模块与后端。

## Baseline (2026-12-21, HEAD 5b5698c)

- `src/components/TasksWorkbenchView.tsx` 的任务弹窗当前是 `max-w-2xl` 纵向平铺：标题、类型、状态、负责人、工时、优先级、进度、截止日期、项目、目标、来源需求、阻塞说明、备注同时可见，类型/状态/优先级等使用 `<select>` 下拉。
- 需求登记弹窗版式：`max-w-5xl max-h-[92vh]` 弹窗壳，头部 `px-5 py-4`，主体 `grid lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]`，辅助信息为 `rounded-xl border border-border-button-default bg-background-secondary-default p-4` 侧卡，底部 `px-5 py-3.5 border-t`。
- 会议/新增纪要弹窗与需求登记共用同一壳层与两栏/侧卡/底栏结构（`MeetingsView.tsx`），字段使用统一的 `labelClass` / `fieldClass` 语义 token 样式。
- FDE-ds 当前没有项目新建/编辑表单（`ProjectsMatrixView` 只读）；版式参照为需求登记弹窗与 `.trellis/spec/frontend/component-guidelines.md` 的通用弹窗约定。
- `TasksWorkbenchView.tsx` 是质量棘轮基线文件（当前 1497 行），改动后不得增长超过基线；当前单测 `npm test` 为 37 个文件 / 118 用例通过。

## Requirements

- R1 任务弹窗复用需求登记弹窗的壳层版式：遮罩、`max-w-5xl max-h-[92vh]` 弹窗卡、头部/底部内边距和边框、主体两栏布局（移动端单栏）。头部只保留标题和关闭按钮，不再放大段字段说明。
- R2 核心可见字段：任务标题（必填）、任务说明/交付要点、负责人（必填）、关联项目、截止日期。任务类型（6 项）、执行状态（4 项）、优先级（3 项）改为可见按钮组，不再使用下拉选择。
- R3 次要字段折叠进「更多设置」（默认收起，原生 details/summary 或等价可访问控件）：预估工时、当前进度、关联目标、来源需求。创建任务时默认收起；编辑任务时默认展开，避免隐藏已有值。阻塞说明仍在状态为 blocked 时直接显示，不隐藏。
- R4 保持创建/编辑语义与载荷不变：默认值初始化、必填校验、工时/进度夹取、`NewTaskPayload` / `FdeTask` 字段映射与 `openCreateModal` / `openEditModal` / `handleSaveTaskModal` 现有行为不变；不改 `App.tsx`、handlers、类型、数据库或 API。
- R5 交互与可访问性：按钮组用 `button type="button"` + `aria-pressed`（或等价单选语义），保留 `task-editor-modal`、`submit-task-editor-btn` 等现有测试钩子；补充必要的新 `data-testid` 便于冒烟检查；不使用新依赖。
- R6 只使用 BoardUI 语义 token 和现有 BoardUI 基础组件/类名模式；不引入原始色值。保持浅色/深色和移动端可用。
- R7 在 `.trellis/spec/frontend/component-guidelines.md` 记录任务表单版式约定（核心字段 + 更多设置折叠），避免后续回退。
- R8 验证：`npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e` 通过；浏览器隔离数据冒烟覆盖新建、编辑、折叠展开、字段提交与移动端版式。

## Acceptance Criteria

- [x] 新建/编辑任务弹窗壳层、两栏栅格、头部/底部与新增需求、会议/新增纪要一致；移动端单栏可滚动
- [x] 核心字段全部可见；类型/状态/优先级为可见按钮组且可选择
- [x] 「更多设置」创建时默认收起、编辑时默认展开；收起状态下提交仍使用当前值/默认值
- [x] 阻塞说明仅在状态为 blocked 时显示
- [x] 新建与编辑提交后任务字段与改动前一致（重点核对类型、状态、优先级、负责人、项目、工时、进度、截止日期、关联目标、来源需求）
- [x] 不修改后端、类型、handlers、数据文件；`git diff` 仅包含本次表单、样式类名、规范与测试钩子
- [x] `npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e` 通过
- [x] 浏览器冒烟通过，记录桌面/移动端与浅/深色结果；未验证项明确列出

## Open Decisions

- D1 已确认：参考「新增需求（登记原始需求）」与「会议/新增纪要」共用版式作为基准（FDE-ds 没有项目表单）。
- D2 弹窗宽度沿用上述两处表单的 `max-w-5xl` 与 `1.7fr / 18rem` 两栏比例（而非保留任务弹窗的 `max-w-2xl`）。
- D3 编辑任务时「更多设置」默认展开（避免隐藏已有值），创建时默认收起。
