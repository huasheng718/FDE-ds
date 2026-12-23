# 统一会议板块视觉并合并成员登记流程

## Goal

让「会议」板块与需求、任务、知识、成员等板块保持同一套工作台视觉与交互结构；同时把「预注册手机号」和「登记新成员」合并为单一成员入驻流程，消除重复入口。

## In Scope

- 会议板块：统一为「KPI 概览条 → 筛选/操作工具栏 → 台账列表」的工作台结构，沿用 BoardUI 语义 token 与现有弹窗视觉规范。
- 成员登记：在「登记新成员」弹窗内同时采集登录手机号/邮箱，一次提交完成成员档案创建与手机号预登记（账号邀请绑定新成员）。
- 账号审批面板：移除重复的「预登记手机号」表单，保留审批、停用/恢复、手机号补录和列表刷新能力。

## Out of Scope

- 不改造账号审批/自助注册后端状态机，不删除已有 `/api/auth/accounts` 预登记接口。
- 不迁移 2.5D 舞台美术配色与 `taskKanbanModel.ts`（已有测试锁定）。
- 不改动会议数据模型和持久化结构。

## Acceptance Criteria

- [x] 会议板块具备与其他工作台一致的 4 列 KPI 概览条、分段筛选 + 搜索 + 主操作工具栏、带表头的台账卡片和统一弹窗。
- [x] 会议原有新增、编辑、删除、类型筛选、搜索、Markdown 编辑、录音/语音识别、文件导入、IMA/钉钉链接校验、项目/任务关联全部保持可用。
- [x] 只有「登记新成员」一个入口能新增成员并预登记登录账号；账号审批面板不再出现「预登记手机号」表单。
- [x] 管理员/负责人在「登记新成员」填写有效手机号后，一次提交生成成员档案、个人成长档案和待本人注册的预登记账号（`member_id` 关联新成员）。
- [x] 手机号重复、格式错误或账号角色无权限时，弹窗显示错误且不会产生半成品成员档案。
- [x] 账号审批面板在成功登记成员后自动刷新，出现该成员的「已预登记」账号记录。

## Children

- `12-17-unify-meetings-style`
- `12-17-unify-member-registration`

## Notes

- 详细需求、设计、执行清单见两个子任务。

## Verification Summary

- Meetings ledger/modal unified with other workbench views; functional CRUD/filter/search/import tests passed.
- Member onboarding unified into `MembersWorkbenchView` + async `App.handleRegisterMember`; duplicate strict guard added server-side with regression test.
- `npm run lint`, `npm test` (32 files / 91 tests), `npm run build` passed.
