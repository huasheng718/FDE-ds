# 统一会议板块视觉风格

## Goal

让会议板块在视觉层次和工作台结构上与需求、任务、知识、成员等板块一致，同时保留会议纪要的全部既有能力。

## Background / Confirmed Facts

- `src/components/MeetingsView.tsx` 目前为单个紧凑卡片：无 KPI 概览、筛选按钮/搜索框样式与其它工作台不同，列表为自成一体的文章行，编辑弹窗为大幅双栏 `<dialog>` + 自主题化 Markdown 编辑器。
- 其它工作台（需求、任务、知识、成员等）统一采用 `space-y-4` 包裹、4 列 KPI 条、`bg-background-primary-default border border-border-button-default rounded-xl` 工具栏/台账卡、`bg-accent-600` 主按钮、固定遮罩 + 居中白色弹窗。
- 会议数据结构与能力保持不变：`MeetingRecord` / `meetingLabels` / `validMeetingSourceUrl`、录音、语音识别追加、文本文件导入、IMA/钉钉链接绑定、项目/任务关联、删除确认、`readOnly` 权限。
- 本地 SQLite `meetings` 表当前为空，需兼顾空态与有数据状态；现有 `tests/meetings*.test.ts` 只覆盖数据层纯函数，不依赖 UI 类名。

## Requirements

- R1 页面结构对齐：采用「4 列 KPI 概览条 + 筛选/操作工具栏 + 台账卡片」三段式，与需求/知识/成员板块同间距、同圆角、同边框与语义 token。
- R2 工具栏：会议类型筛选使用与其它视图一致的分段控件样式；搜索框使用 BoardUI `InputBase`（带 Search 图标）；主操作「新增纪要」放在工具栏右侧，只读模式下隐藏并展示只读提示。
- R3 台账列表：卡片头部展示标题、条数、说明；每行展示日期/时间/时长、类型标签、标题、纪要正文（长文可展开/收起）、参会人、关联项目/任务、来源及来源链接、编辑/删除操作；行操作仅非只读可见。
- R4 编辑弹窗：改为与其它板块一致的遮罩 + 居中卡片弹窗（头部标题/关闭、可滚动主体、底部取消/保存操作条）；字段标签、输入框、按钮样式沿用其它弹窗的 token 规范；保留 Markdown 编辑器并做统一样式覆盖。
- R5 能力保持：新增、编辑、删除、筛选、搜索、录音/停止/试听/下载、语音识别、文本文件导入、来源链接校验、标题目录提取、项目/任务关联、只读限制全部保持。
- R6 可访问性与测试标识：保留或补充 aria-label、role、状态提示；为视图、工具栏按钮、列表行与弹窗补充稳定的 `data-testid`。

## Acceptance Criteria

- [x] 会议页与至少需求、知识两个工作台在 KPI 条、工具栏、台账卡片和弹窗四个层面视觉结构一致。
- [x] 空态、有数据、只读、录音中、编辑/新增弹窗均正常显示且不出现布局溢出。
- [x] 可通过界面新增一条纪要并编辑、筛选、搜索、删除；数据保存仍经由 `setMeetings`。
- [x] 录音、文本导入、来源链接校验等原有逻辑无回归。
- [x] `npm run lint`、`npm test`、`npm run build` 通过。

## Out of Scope

- 不引入后端新接口或修改会议数据模型。
- 不替换 Markdown 编辑器为纯文本域（保留现有编辑功能）。
- 不迁移 2.5D 舞台与历史遗留的 `stage/*` 配色。

## Verification

- `npm run lint` passed.
- `npm test` passed (32 files / 91 tests after member task).
- `npm run build` passed.
- Isolated production server browser smoke: empty state, add (title from first line), type filter, search, edit, delete, text-file import, Escape close; computed radii/borders/tokens matched workbench cards.
