# 合并预注册手机号与登记新成员

## Goal

把「预注册手机号」和「登记新成员」合并为一个成员入驻流程：在成员板块右上角的「登记新成员」弹窗内一次填写成员资料、登录手机号与可选邮箱，提交后同时创建成员档案、成长档案和预登记登录账号，并移除账号审批面板中重复的预登记表单。

## Background / Confirmed Facts

- `src/components/AccountApprovalPanel.tsx` 目前包含「预登记手机号」表单（`account-preregister-form`，含手机号/邮箱/姓名/绑定成员/角色/部门），调用 `apiClient.preRegisterAccount` (`POST /api/auth/accounts`) 写入 `account_invites`。
- `src/components/MembersWorkbenchView.tsx` 右上角「登记新成员」弹窗只创建成员档案与成长档案（`onRegisterMember` → `App.handleRegisterMember`），不会创建登录账号。
- 两处入口都能“新增一个人”，导致重复；账号审批面板中只有管理员/负责人可见，成员登记按钮当前所有人可见。
- 后端 `preRegisterPhone` 支持 `phone/email/name/memberId/role/department`，返回合并的账号列表；`account_invites.member_id` 可绑定成员 ID；成员本人用该手机号注册时会自动激活并绑定。
- 现有测试 `tests/auth-account-flow.test.ts`、`tests/auth-phone-routes.test.ts` 覆盖后端预登记与注册激活，需保持通过。

## Requirements

- R1 单一入口：成员板块只保留「登记新成员」作为新增与预登记入口；`AccountApprovalPanel` 删除「预登记手机号」表单及对应状态/处理函数。
- R2 统一表单：在职新成员登记时「登录手机号」为必填（本地校验大陆手机号，可带 `+86` 空格/短横线）；可选「联系邮箱」；离职档案登记时不创建登录账号（手机号可留空）。
- R3 原子性：提交时先调用账号预登记接口（携带本次生成的成员 ID），成功后再更新成员/成长档案/试用期状态；接口失败（手机号已存在、格式错误、无权限等）时在弹窗内显示错误且不新增成员档案。
- R4 账号关联：预登记账号的 `memberId` 指向新成员 ID，`name` 为成员姓名，`role` 为 `member`，`department` 由成员分组与岗位组成（`teamGroup · role`）。
- R5 刷新与反馈：登记成功后关闭弹窗、重置字段、刷新账号审批面板列表（新预登记账号出现）；失败时保持弹窗打开并显示错误信息。
- R6 权限：只有管理员/负责人（`admin`/`lead`）可看到并使用「登记新成员」入口（与账号管理权限一致）；其他角色只读查看成员列表。
- R7 兼容：不修改后端接口契约与数据库结构；`RegisterMemberPayload` 增加账号字段并保持原有成员字段；`AccountApprovalPanel` 的审批、停用、恢复、手机号补录、刷新能力保持。

## Acceptance Criteria

- [x] 账号审批面板中不再出现「预登记手机号」表单及 `account-preregister-*` testid。
- [x] 成员板块右上角仍有且仅有「登记新成员」入口；管理员/负责人填写姓名、岗位、手机号后提交，成员列表与账号审批面板同时出现新成员和新预登记账号（状态「已预登记」，绑定成员名）。
- [x] 无效手机号、重复手机号、重复邮箱或接口失败时，弹窗内显示错误且成员列表不新增成员。
- [x] 离职档案提交不调用预登记接口，不产生账号邀请。
- [x] 非管理员/负责人看不到登记按钮；只读角色仍能浏览成员与账号列表。
- [x] 原有成员档案创建（成长档案、试用期、通知/Toast）仍正常工作。
- [x] `npm run lint`、`npm test`、`npm run build` 通过；浏览器冒烟覆盖成功/失败提交与权限可见性。

## Out of Scope

- 不修改 `/api/auth/accounts`、`preRegisterPhone` 或注册激活逻辑。
- 不提供批量导入成员/账号。
- 不新增账号审批工作流状态。

## Verification

- `npm run lint` passed.
- `npm test` passed (32 files / 91 tests, includes new strict pre-registration test).
- `npm run build` passed.
- Isolated production server browser smoke (admin): unified registration creates member + invite with `member_id` linkage; duplicate phone shows inline error and leaves no member; invalid phone rejected locally; resigned member skips account; non-admin sees no register button/account approval panel.
