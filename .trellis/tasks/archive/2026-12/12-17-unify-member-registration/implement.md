# Implement — 合并预注册手机号与登记新成员

- [x] 1. 更新 `RegisterMemberPayload` 与 `onRegisterMember` 类型；MembersWorkbenchView 引入手机号校验工具与 `canManageAccounts`。
- [x] 2. 在「登记新成员」弹窗内新增登录账号区块：手机号（在职必填）、联系邮箱（选填）、说明文字；补 `regError` 展示与提交中禁用。
- [x] 3. 将 App `handleRegisterMember` 改为 async，先调用 `apiClient.preRegisterAccount` 再落成员/成长档案/试用期/通知；按 `memberId` 绑定新成员。
- [x] 4. 精简 `AccountApprovalPanel`：删除预登记表单、状态和 handler；加入 `refreshKey` 触发重新加载。
- [x] 5. 在 MembersWorkbenchView 中维护 `accountsRefreshKey` 并传递给 AccountApprovalPanel；提交成功递增；权限控制按钮与弹窗。
- [x] 6. 运行 `npm run lint`、`npm test`、`npm run build`；浏览器验证成功登记、重复手机号失败、离职档案、非管理员不可见、账号审批面板刷新。

## Validation

- `npm run lint`
- `npm test`
- `npm run build`
- 浏览器冒烟（隔离数据库）：admin 登记新成员（新手机号）→ 成员列表新增 + 账号审批面板出现已预登记账号且绑定成员；再用重复手机号提交 → 弹窗内报错且成员未新增；非管理员查看成员页无登记按钮。

## Rollback Points

- 步骤 3-5 后可回滚三处组件改动；无后端/数据迁移可回滚。
