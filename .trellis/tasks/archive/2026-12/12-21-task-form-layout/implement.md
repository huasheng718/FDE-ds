# Implement

> 状态：已完成（2026-12-21）。

## Steps

- [x] 1. 读取 `TasksWorkbenchView.tsx` 当前任务弹窗与样式约定，确认 `TASK_PRIORITY_OPTIONS` 导入和现有测试钩子。
- [x] 2. 将任务弹窗壳层/两栏主体改为与新增需求、会议/新增纪要一致；新增 `showMoreSettings` 状态并接入创建/编辑默认值。
- [x] 3. 左栏实现标题、说明、阻塞说明条件字段与 `<details>` 更多设置（工时、进度、目标、来源需求）。
- [x] 4. 右栏实现类型/状态/优先级按钮组（可见按钮，替换下拉），保留负责人/项目/截止日期。
- [x] 5. 保留 `handleSaveTaskModal`、默认值与测试钩子；补充必要 `data-testid`。
- [x] 6. 在 `.trellis/spec/frontend/component-guidelines.md` 记录任务表单「核心字段 + 更多设置」版式约定。
- [x] 7. 运行 `npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e`；检查 `TasksWorkbenchView.tsx` 行数不超过 1497。
- [x] 8. 浏览器隔离冒烟：新建、编辑、更多设置默认状态与回填、字段保存、桌面/移动端、浅/深色；记录结果。

## 验证命令

- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run lint`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm test`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run build`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run quality:check`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run test:e2e`
- 浏览器：临时 SQLite 快照 + 临时管理员会话，启动临时端口服务，用 Playwright 断言结构与提交流程；完成后清理临时文件与后台进程。

## 回滚点

- 改动集中在单个组件与一份规范文档；如需回滚，revert 本次实现提交即可，不影响数据与 API。

## 验证记录（2026-12-21）

- `npm run lint`：通过
- `npm test`：37 个文件 / 118 用例通过
- `npm run quality:check`：通过；`TasksWorkbenchView.tsx` 由 1497 行降至 1382 行（基线 1497）
- 隔离快照 `npm run build`：通过；`npm run test:e2e`：2 个用例通过
- 浏览器（system Chrome + 临时 SQLite 快照 + 临时管理员会话）22 项断言通过：
  - 1440×900 弹窗宽 1024（max-w-5xl），主区 608px 与侧卡 358px 并排；390×844 单栏堆叠、弹窗 358px 且底部按钮可见
  - 可见按钮组 6/4/3（类型/状态/优先级），弹窗仅剩 4 个下拉（目标/来源需求/负责人/项目）
  - 新建时「更多设置」默认收起；编辑时默认展开；阻塞说明仅 blocked 时出现
  - 新建提交后持久化字段完整（类型/状态/优先级/负责人/项目/目标/来源需求/工时/进度/说明）；编辑保存后仅优先级变化，其余字段保持
  - 深色模式弹窗表面切换为深色 token；页面无运行错误（控制台 1 个静态资源 404，与本次功能无关）
