# Design — 统一会议板块视觉风格

## 架构与边界

- 修改范围：`src/components/MeetingsView.tsx`（重写渲染层与弹窗布局），`src/index.css`（仅添加 `.meeting-md-editor` 的 token 样式覆盖），必要时 `src/App.tsx` 无需改 props。
- 状态与事件逻辑尽量原样保留：`filter`、`query`、`editing`、`selectedSource`、录音相关 refs/状态、`submit`、`startRecording`、`stopRecording`、`importTextFile`、`sortKey`。
- 用 `useMemo` 计算 KPI 指标，避免每次渲染重复遍历：
  - total / usedTypes
  - linkedCount（有 projectId 或 taskId）/ linkRate
  - externalCount（source !== manual）/ ima、dingtalk、file 计数
  - latest = 排序后的第一条
- 将当前原生 `<dialog>` + `showModal()` 改为与其他板块一致的 `editing !== null` 条件渲染固定遮罩弹窗，保留 ESC 关闭（可加 keydown 监听）与录音/播放资源清理。
- 弹窗结构：外层 `fixed inset-0 z-50 ... bg-black/50`，内层 `bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl`；头部、可滚动内容区、底部操作条。
- 表单样式常量统一：
  - label：`block text-xs font-medium text-text-secondary mb-1`
  - input/select：`w-full px-3 py-2 text-xs bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600`
  - 次要按钮：`px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer`
  - 主按钮：`px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer`
- 类型标签使用 `bg-accent-50 text-accent-700 border border-accent-200`；来源/元信息使用 `text-[11px] text-text-tertiary`。
- MDEditor 保持 `data-color-mode="light"`，在 `src/index.css` 以 `.meeting-md-editor .w-md-editor*` 覆盖圆角、边框、背景、工具栏为语义 token；不改库内部结构。
- 长正文默认 `line-clamp-4`，通过 `expandedIds` Set 支持展开/收起，避免台账行过长；保留换行。
- 行为兼容：`submit` 使用 `event.currentTarget` 的 FormData，所有字段 `name` 保持不变；`draftDate` 和 `draftType` 仍受控；录音清理函数在关闭弹窗时执行。
- 只读：`readOnly` 时隐藏新增/编辑/删除按钮，工具栏显示只读提示；列表仍可筛选/搜索/查看。

## Rollback

- 仅涉及前端渲染与局部 CSS，可回滚 `MeetingsView.tsx` 与 `index.css` 两个文件的改动。
