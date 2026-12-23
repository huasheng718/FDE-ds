# Implement

> 状态：已完成（2026-12-22）。

## Steps

- [x] 1. 建立生命周期类型与持久化：`types/fde.ts` 增加 `ProjectLifecycleStatus` 与 `lifecycleStatus?`；`schema.ts`、`db.ts`（迁移+映射）、`writeOperations.ts`（写入）同步。
- [x] 2. 新增 `src/app/handlers/projects.ts`：引用统计、生命周期规则、草稿校验、新建/编辑映射、默认值。
- [x] 3. 新增 `src/components/ProjectEditorModal.tsx`：共用弹窗版式、核心字段、按钮组、更多设置折叠、错误提示。
- [x] 4. 修改 `ProjectsMatrixView.tsx`：新增按钮、编辑、删除/停用、归档、启用、状态徽标、确认提示与 toast；通过 `setProjects` 持久化。
- [x] 5. 接线 `App.tsx`：在既有 `<ProjectsMatrixView>` 属性行合并新增 props，行数保持 ≤3783；不改 import。
- [x] 6. 更新 `.trellis/spec/frontend/component-guidelines.md`（项目弹窗/生命周期规则）与 `docs/database.md`（projects 新列迁移）。
- [x] 7. 新增 `tests/project-lifecycle.test.ts`（规则、默认值、校验、数据库往返）。
- [x] 8. 运行 `npm run lint`、`npm test`、`npm run build`、`npm run quality:check`、`npm run test:e2e`。
- [x] 9. 隔离快照浏览器冒烟：新增/编辑/空项目删除/非空项目停用/完成归档/状态徽标/移动端/浅深色；清理临时文件与后台进程。

## 验证命令

- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run lint`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm test`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run build`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run quality:check`
- `PATH="$HOME/.nvm/versions/node/v24.22.2/bin:$PATH" npm run test:e2e`
- 行数检查：`wc -l src/App.tsx src/components/views/ProjectsMatrixView.tsx src/components/ProjectEditorModal.tsx src/app/handlers/projects.ts`

## 回滚点

- 数据迁移是兼容性 `ALTER TABLE ADD COLUMN ... DEFAULT 'active'`，回退代码不影响旧数据读取（旧代码忽略新列）。
- 实现可整体按提交 revert；不修改既有项目字段值。

## 验证记录（2026-12-22）

- `npm run lint`：通过
- `npm test`：38 个文件 / 127 用例通过（新增项目生命周期规则与数据库往返 9 项）
- `npm run quality:check`：通过；行数 `App.tsx` 3782（基线 3783）、`ProjectsMatrixView.tsx` 421、`ProjectEditorModal.tsx` 325、`handlers/projects.ts` 259，均 ≤500
- 隔离快照 `npm run build`：通过；`npm run test:e2e`：2 个用例通过
- 旧库迁移：从未含 `lifecycle_status` 的真实库快照启动后，`projects` 表自动补齐列，既有 7 个项目均为 `active`
- 浏览器（system Chrome + 临时库快照 + 临时管理员会话）27 项断言通过：
  - 新弹窗 `max-w-5xl` 两栏（608 / 358px）、按钮组 2/4/3、更多设置新建收起/编辑展开；390px 下为单栏且底部按钮可见
  - 重复编号（大小写不敏感）显示「项目编号已存在」且不关闭弹窗
  - 新增空项目持久化；活动空项目显示编辑/删除、归档禁用并带 100% 提示；编辑后字段持久化；删除后从 workspace 消失
  - 非空项目无删除、有停用；停用后显示「已停用」且仅可启用/定位；启用恢复活动；进度改为 100 后归档显示「已归档」且无编辑/停用/删除/归档/启用入口
  - 确认框包含引用统计（任务 3、需求 2、目标 3、日报 304、成员档案 7）；深色弹窗前景/背景使用语义 token，页面无运行错误（控制台 1 个静态资源 404 与本次功能无关）
