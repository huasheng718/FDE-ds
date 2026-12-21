# Design

## 版式参照（2026-12-21 确认）

「登记原始需求」（`RequirementsWorkbenchView.tsx`）与「会议/新增纪要」（`MeetingsView.tsx`）共用同一弹窗版式：

- 遮罩 `fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4`；弹窗卡 `bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl`。
- 头部 `px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0`；标题 `text-base font-semibold text-text-primary`。
- `<form className="flex-1 min-h-0 flex flex-col overflow-hidden">`；主体 `p-5 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)] text-xs`。
- 左主区 `flex min-w-0 flex-col gap-3`；右侧卡 `min-w-0 rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3`。
- 字段标签 `block text-xs font-medium text-text-secondary mb-1`；控件 `w-full px-3 py-2 text-xs bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600`。
- 底栏 `px-5 py-3.5 border-t border-border-button-default flex justify-end gap-2 shrink-0`。

## 结构

只改 `src/components/TasksWorkbenchView.tsx` 的任务编辑弹窗 JSX 与少量局部状态/导入：

- 弹窗壳层从 `max-w-2xl` 改为与需求登记一致的 `max-w-5xl max-h-[92vh]`；外层遮罩使用 `bg-black/50 p-4`；头部 `px-5 py-4 border-b`；底部 `px-5 py-3.5 border-t`。
- `<form>` 内主体改为 `p-5 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]`。

## 左栏（主区，`min-w-0`）

1. 任务标题 `<input required>`（保留现有 `formTitle` 绑定）。
2. 任务说明 / 交付要点 `<textarea rows={6}>`（保留 `formDesc` 绑定）。
3. `formStatus === 'blocked'` 时的阻塞说明（保留现有条件显示与 `formBlockerNote`）。
4. `<details>` 更多设置：
   - `summary` 文案「更多设置」，使用语义 token 的轻量按钮式标题。
   - 内容：预估工时、当前进度、关联目标、来源需求；保留现有输入类型、范围、选项和事件处理。
   - 新增 `const [showMoreSettings, setShowMoreSettings] = useState(false)`；`openCreateModal` 重置为 `false`，`openEditModal` 设为 `true`；`<details open={showMoreSettings} onToggle={(e) => setShowMoreSettings(e.currentTarget.open)}>`。

## 右栏（辅助信息卡）

`<aside className="min-w-0 rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3">`：

1. 任务类型：`fieldset` + `legend` + 6 个可见按钮，3 列网格；使用 `TASK_TYPES`；`aria-pressed={formTaskType === tp}`。
2. 执行状态：`fieldset` + `legend` + 4 个可见按钮，2 列网格；显式 `['todo','in_progress','blocked','done']`；`aria-pressed={formStatus === st}`。
3. 优先级：`fieldset` + `legend` + 3 个可见按钮，3 列网格；使用 `TASK_PRIORITY_OPTIONS`；`aria-pressed={formPriority === p}`。
4. 负责人：保留现有 `<select>` 与过滤离职逻辑。
5. 关联项目：保留现有 `<select>`。
6. 截止日期：保留现有文本输入（`如：12-18` 占位）。

按钮组视觉沿用工作台分段控件：外层 `p-1 bg-background-tertiary-default rounded-lg`，选中项 `bg-background-primary-default text-text-primary shadow-xs`，未选中 `text-text-secondary hover:text-text-primary`；不引入新颜色或组件依赖。所有控件保持 `text-xs` 与现有表单间距；选中按钮的 `aria-pressed` 与 `type="button"` 明确。

## 不变部分

- 状态字段名、`openCreateModal` / `openEditModal` 的默认值逻辑、`handleSaveTaskModal` 的载荷构造和夹取规则完全保留。
- `data-testid="task-editor-modal"`、`data-testid="submit-task-editor-btn"` 保留；可增加 `data-testid="task-more-settings"`、`task-type-group`、`task-status-group`、`task-priority-group` 供冒烟定位。
- `ConvertRequirementToTasksModal`、任务看板/详情、需求、项目、后端均不改。

## 风险与替代

- 若 `TasksWorkbenchView.tsx` 文件行数超过质量基线（1497），先尝试压缩重复类名/结构；仍超出时将按钮组拆为组件内小函数不算文件增长，必要时再评估是否值得独立文件（优先避免过早抽象）。
- 移动端：弹窗 `max-h-[92vh]`、主体滚动、底部按钮固定可见；浏览器冒烟在 390px 宽度检查。
- 编辑时展开更多设置可避免隐藏已有值；若希望统一收起，参数化 `showMoreSettings` 初始值即可。

## 验证

- 静态：`npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e`。
- 浏览器（隔离临时 SQLite 快照 + 临时会话，Node 24）：
  - 驾驶舱进入任务页，打开新建弹窗：核对版式/两栏/宽度、核心字段可见、类型/状态/优先级为按钮组、更多设置默认收起。
  - 填写标题/说明/负责人/项目/类型/状态/优先级/截止日期并展开设置工时/进度/目标/来源需求后提交，刷新确认任务字段、筛选与详情一致。
  - 打开已有任务编辑：更多设置默认展开且字段回填；不修改直接保存/取消不产生脏写。
  - 390×844 视口核对单栏滚动与底部按钮可用；浅色/深色无不可读项。
