# Design — 合并预注册手机号与登记新成员

## Boundaries

- `src/components/MembersWorkbenchView.tsx`
  - 扩展 `RegisterMemberPayload`：`phone?: string; email?: string;`
  - 新增弹窗状态：`regPhone`、`regEmail`、`regError`、`regSubmitting`；账号面板刷新计数 `accountsRefreshKey`。
  - 提交 handler 改为 async：本地校验姓名/岗位/手机号（`normalizeChinaMobile`/`isValidChinaMobile`/`CHINA_MOBILE_HINT`）；调用 `await onRegisterMember(payload)`；catch 错误写入 `regError`；成功重置表单并 `setAccountsRefreshKey(k => k + 1)`。
  - 权限：`canManageAccounts = currentUser.role === 'admin' || currentUser.role === 'lead'`；仅该角色渲染「登记新成员」按钮和弹窗。
- `src/App.tsx`：`handleRegisterMember` 改为 async：
  1. 生成 `id = fde-...`；
  2. 若 `employmentStatus !== 'resigned'` 且提供手机号，先 `await apiClient.preRegisterAccount({ phone, email, name, memberId: id, role: 'member', department: `${teamGroup} · ${role}` })`；
  3. 成功后更新 `members`、`memberDossiers`、`probationPlans`、通知、Toast；返回。
  - 错误向上抛出给弹窗展示；由于先 API 后本地 state，失败不会残留成员档案。
- `src/components/AccountApprovalPanel.tsx`
  - 删除预登记状态（`prePhone` 等）、`handlePreRegister`、`handleMemberSelect`、整个 `account-preregister-form` 区块及相关图标/组件导入（`InputBase`、`Mail`、`UserPlus`）。
  - 保留 `memberOptions` 供绑定成员名展示。
  - 新增可选 prop `refreshKey?: number`；`loadAccounts` effect 依赖 `refreshKey`，成员登记成功后自动刷新列表。
  - 标题区可补充说明：新成员登记时自动预登记手机号，本面板负责审批/状态/手机号管理。
- 类型：`MembersWorkbenchViewProps.onRegisterMember: (payload: RegisterMemberPayload) => Promise<void> | void`（App 中 async 实现）；`AccountApprovalPanelProps` 增加 `refreshKey?: number`。

## Data Flow

```
MembersWorkbenchView (modal submit)
  → validate phone locally
  → onRegisterMember(payload) [App async]
      → apiClient.preRegisterAccount(...)
         → POST /api/auth/accounts → account_invites (member_id = new id)
      → setMembers / setMemberDossiers / setProbationPlans / notifications
  ← success: reset form, close modal, increment accountsRefreshKey
  ← error: setRegError, keep modal open, no member state change
AccountApprovalPanel useEffect([canManage, loadAccounts, refreshKey])
  → reload GET /api/auth/accounts → shows invite row
```

## Trade-offs / Compatibility

- 手机号必填仅针对在职新成员；离职档案不创建登录账号，避免离职人员被自动激活。改手机号为选填会削弱“预注册”目标；若未来需要仅建档成员，可在表单中显式勾选。
- 入口权限收紧到 admin/lead，与 `/api/auth/accounts` 的后端鉴权一致；非管理员不再看到会触发 403 的登记按钮。
- 已有 `account_invites` 数据继续由账号审批面板展示，不清库。
- 预登记失败通过抛错阻止成员创建，保持原子性；缺点是极端情况下成员状态同步可能滞后于账号邀请，但刷新/重试可恢复。

## Rollback

- 回滚 App、MembersWorkbenchView、AccountApprovalPanel 三个文件的改动即可；后端无变更。
