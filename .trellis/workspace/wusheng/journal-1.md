# Journal - wusheng (Part 1)

> AI development session journal
> Started: 2026-12-09

---



## Session 1: Trellis 初始化与 M1-M7 里程碑规划

**Date**: 2026-12-09
**Task**: Trellis 初始化与 M1-M7 里程碑规划
**Branch**: `main`

### Summary

初始化 Trellis 工作流，创建 7 个里程碑任务并编写 prd/design/implement，恢复被误删的 initialFdeState.ts 种子数据

### Main Changes

- trellis init 生成 .trellis 结构与 spec 脚手架
- 创建 M1-M7 里程碑任务，各含 prd.md/design.md/implement.md 与上下文清单
- 从 9d4bebd 恢复 src/data/initialFdeState.ts 并提交

### Git Commits

| Hash | Message |
|------|---------|
| `eaa9988` | (see git log) |

### Testing

- [OK] task.py validate 全部通过
- [OK] npm run lint / build 通过（此前验证）

### Status

[OK] **Completed**

### Next Steps

- 开始 M1 运行基础固化：Node 版本固化与运行时自检脚本


## Session 2: M1 运行基础固化完成

**Date**: 2026-12-09
**Task**: M1 运行基础固化完成
**Branch**: `main`

### Summary

完成 Node 24 运行时固化、node:sqlite 自检、生成物忽略、启动 README；lint/build/生产 health 全部通过

### Main Changes

- 新增 .nvmrc、engines.node >=22 与 check-runtime.mjs
- 更新 package scripts predev/prebuild/check:runtime
- 补充 README 运行说明并扩展 .gitignore

### Git Commits

| Hash | Message |
|------|---------|
| `5c6e9a4` | (see git log) |

### Testing

- [OK] Node 20 自检按预期失败，Node 24 自检通过
- [OK] npm run lint 通过
- [OK] npm run build 通过
- [OK] 生产服务 /api/health 返回 200

### Status

[OK] **Completed**

### Next Steps

- 启动 M2 认证与持久化可靠性


## Session 3: M4-M7 第二轮增量实现

**Date**: 2026-12-09
**Task**: M4-M7 第二轮增量实现
**Branch**: `main`

### Summary

补齐 GitHub Commit/PR 查询/合并 API，扩展四类 Gemini API与限流，补充 Compose/API文档，并增加统一错误模型；lint/test/build通过，仍需前端 Mock 清理与深度重构

### Main Changes

- GitHub 客户端支持内容提交、PR 查询、合并
- AI 四类接口与限流已完成
- Docker Compose、API 文档与部署资料已补充

### Git Commits

| Hash | Message |
|------|---------|
| `396a8ec` | (see git log) |
| `8aac218` | (see git log) |
| `d007e3d` | (see git log) |
| `45d9783` | (see git log) |
| `6ae2f92` | (see git log) |
| `959b051` | (see git log) |

### Testing

- [OK] npm run lint/test/build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 清理前端 Mock Repository Sync 并开始 App/db 拆分


## Session 4: 第三轮：GitHub 与 AI 测试覆盖

**Date**: 2026-12-09
**Task**: 第三轮：GitHub 与 AI 测试覆盖
**Branch**: `main`

### Summary

新增 GitHub 客户端成功/错误/鉴权测试与 Gemini 配置/限流测试；3 个测试文件、6 个测试通过，lint/build 通过

### Main Changes

- 新增 tests/github-client.test.ts
- 新增 tests/ai-client.test.ts

### Git Commits

| Hash | Message |
|------|---------|
| `25de54e` | (see git log) |

### Testing

- [OK] npm test：3 files / 6 tests passed
- [OK] npm run lint/build passed

### Status

[OK] **Completed**

### Next Steps

- 继续清理 Issue Mock 同步并完善 Trellis 阶段状态


## Session 5: 第三轮补充：GitHub 仓库解析与测试

**Date**: 2026-12-09
**Task**: 第三轮补充：GitHub 仓库解析与测试
**Branch**: `main`

### Summary

新增 GitHub HTTPS/SSH 仓库地址解析工具与测试；当前共 4 个测试文件、8 个测试通过，lint/build 通过

### Main Changes

- 新增 parseGitHubRepositoryUrl

### Git Commits

| Hash | Message |
|------|---------|
| `f09fcd0` | (see git log) |

### Testing

- [OK] npm test：4 files / 8 tests passed

### Status

[OK] **Completed**

### Next Steps

- 清理前端 Mock Repository Console 并接入真实 GitHub API


## Session 6: 第四轮：复合同步与 AI 用量

**Date**: 2026-12-09
**Task**: 第四轮：复合同步与 AI 用量
**Branch**: `main`

### Summary

新增复合 GitHub branch→commit→PR 同步接口，补充 AI 结构与内存用量记录；npm test 4 files/8 tests、lint/build通过

### Main Changes

- 新增 POST /api/repositories/sync
- 新增 AI schemas 与 usage 模块

### Git Commits

| Hash | Message |
|------|---------|
| `3efa72e` | (see git log) |
| `108f567` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 将 Issue 前端 Mock 面板接入复合同步 API，并拆分 App/db


## Session 7: 第五轮：质量测试与同步准备

**Date**: 2026-12-09
**Task**: 第五轮：质量测试与同步准备
**Branch**: `main`

### Summary

补充 AI 用量与健康契约测试，当前 6 个测试文件通过；代码结构检查确认 Issue Mock 仍待替换

### Main Changes

- 新增 AI usage 测试与 health contract 测试

### Git Commits

| Hash | Message |
|------|---------|
| `06516c3` | (see git log) |

### Testing

- [OK] npm test、lint、build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 替换 Issue Mock Repository Sync UI


## Session 8: 第六轮：API 集成测试与 AI 管理接口

**Date**: 2026-12-09
**Task**: 第六轮：API 集成测试与 AI 管理接口
**Branch**: `main`

### Summary

新增健康 API 集成测试、AI usage 管理接口和测试文档；当前 9 个测试文件、13 个测试通过

### Main Changes

- 新增 GET /api/ai/usage lead/admin 接口
- 补充 /api/health 集成测试和 AI usage 路由契约测试

### Git Commits

| Hash | Message |
|------|---------|
| `4d492ea` | (see git log) |
| `b69c05d` | (see git log) |
| `7a41cfa` | (see git log) |

### Testing

- [OK] npm test：9 files / 13 tests passed
- [OK] npm run lint passed

### Status

[OK] **Completed**

### Next Steps

- 继续处理 Issue Mock UI、状态审计及 App/db 重构


## Session 9: 第七轮：Issue Mock 清理与真实 GitHub 接入

**Date**: 2026-12-09
**Task**: 第七轮：Issue Mock 清理与真实 GitHub 接入
**Branch**: `main`

### Summary

Issue 工作台已改用 onSyncIssue 与 /api/repositories/sync；清理 Mock 控件标识、Mock 字段和创建时随机 commit/PR，lint/test/build通过

### Main Changes

- 前端 Issue 操作接入真实 GitHub sync API
- 删除 mockCommitSha/mockPrNumber 类型和展示引用

### Git Commits

| Hash | Message |
|------|---------|
| `20cc5d5` | (see git log) |
| `485e4ce` | (see git log) |

### Testing

- [OK] npm test：9 files / 13 tests passed
- [OK] npm run lint/build passed

### Status

[OK] **Completed**

### Next Steps

- 完成 SQLite issue sync 审计表与 App/db 结构拆分


## Session 10: 第八轮：Issue 同步审计表

**Date**: 2026-12-09
**Task**: 第八轮：Issue 同步审计表
**Branch**: `main`

### Summary

增加 issue_sync_events 表、旧库字段迁移和 recordIssueSyncEvent 写入函数；清理 Mock 后 lint/test/build继续通过

### Main Changes

- 新增 Issue 同步审计表与 commit_sha/pr_number 字段迁移

### Git Commits

| Hash | Message |
|------|---------|
| `f60c5d4` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 在同步 API/前端 handler 中写入事件并继续拆分 App/db


## Session 11: 第九轮：同步 API 审计接入

**Date**: 2026-12-09
**Task**: 第九轮：同步 API 审计接入
**Branch**: `main`

### Summary

将 recordIssueSyncEvent 接入复合 GitHub sync API，lint/test/build 通过；事件表和旧库字段迁移已验证

### Main Changes

- 同步成功后写入 issue_sync_events

### Git Commits

| Hash | Message |
|------|---------|
| `697f9fe` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 接入 branch/commit/PR/merge 各独立 API 事件并补数据库测试


## Session 12: 第十轮：服务端审计仓库拆分与测试

**Date**: 2026-12-09
**Task**: 第十轮：服务端审计仓库拆分与测试
**Branch**: `main`

### Summary

将 Issue 审计写入函数抽取到 server/audit.ts，db 保留兼容导出；新增审计契约测试，10 个测试文件/14 个测试通过

### Main Changes

- 抽取 src/server/audit.ts
- 新增 issue audit contract 测试

### Git Commits

| Hash | Message |
|------|---------|
| `9d49738` | (see git log) |
| `4400e4d` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 继续 AI usage SQLite 持久化、App hooks 拆分和 Trellis 任务归档


## Session 13: 第十一轮：AI SQLite 持久化与前端 Hook 边界

**Date**: 2026-12-09
**Task**: 第十一轮：AI SQLite 持久化与前端 Hook 边界
**Branch**: `main`

### Summary

AI 用量落 SQLite ai_usage 表，新增 workspace persistence Hook 边界；11 个测试文件/15 个测试通过

### Main Changes

- 新增 server/ai/usageStore.ts
- 新增 useWorkspacePersistence Hook 骨架

### Git Commits

| Hash | Message |
|------|---------|
| `843de91` | (see git log) |
| `8c10d2e` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 将 App.tsx 现有持久化逻辑迁移到 Hook并完成 API 审计事件覆盖


## Session 14: 第十二轮：GitHub 全操作审计覆盖

**Date**: 2026-12-09
**Task**: 第十二轮：GitHub 全操作审计覆盖
**Branch**: `main`

### Summary

branch/commit/PR/merge 四个独立 API 均写入 issue_sync_events；lint/test/build 通过，测试 11 files/15 tests

### Main Changes

- 为 branch、commit、pull-request、merge 路由补充审计事件

### Git Commits

| Hash | Message |
|------|---------|
| `8ed7250` | (see git log) |

### Testing

- [OK] npm test、npm run lint、npm run build 全部通过

### Status

[OK] **Completed**

### Next Steps

- 完成 App.tsx 持久化迁移、E2E 与 Trellis 任务归档


## Session 15: 第十二轮：E2E 与阶段归档

**Date**: 2026-12-09
**Task**: 第十二轮：E2E 与阶段归档
**Branch**: `main`

### Summary

AI usage API 改为 SQLite 查询，新增 Playwright health E2E 并通过；M4-M7 Trellis 任务已归档

### Main Changes

- 新增 usageQuery SQLite 查询
- 新增 Playwright 配置与 health smoke test
- 归档 M4/M5/M6/M7 Trellis 任务

### Git Commits

| Hash | Message |
|------|---------|
| `360ebfb` | (see git log) |
| `5ac185f` | (see git log) |

### Testing

- [OK] npm test、lint、build 全部通过
- [OK] Playwright 1 test passed

### Status

[OK] **Completed**

### Next Steps

- 完成最终全量验证并归档 bootstrap 指引任务


## Session 16: 第十三轮：持久化 Hook、Issue 仓库拆分与数据库备份

**Date**: 2026-12-09
**Task**: 第十三轮：持久化 Hook、Issue 仓库拆分与数据库备份
**Branch**: `main`

### Summary

App.tsx 持久化迁移到 useWorkspacePersistence，db.ts 抽出 issuesRepository，补充 db:backup 与数据库文档；13 测试文件/18 测试与 E2E 通过

### Main Changes

- useWorkspacePersistence 承载 delta 计算、防抖、重试
- 新增 src/server/repositories/issuesRepository.ts
- 新增 db:backup 脚本与 docs/database.md

### Git Commits

| Hash | Message |
|------|---------|
| `b6f2460` | (see git log) |
| `d592955` | (see git log) |
| `415bca4` | (see git log) |
| `d120384` | (see git log) |

### Testing

- [OK] npm test：13 files / 18 tests passed
- [OK] npm run lint/build passed
- [OK] Playwright health E2E passed

### Status

[OK] **Completed**

### Next Steps

- 最终验收并归档 bootstrap 指引任务


## Session 17: 第十四轮：Issue handlers 抽取

**Date**: 2026-12-09
**Task**: 第十四轮：Issue handlers 抽取
**Branch**: `main`

### Summary

App.tsx 的 Issue 增删改、同步、评论逻辑抽取到 src/app/handlers/issues.ts，新增 3 个 handler 测试；14 个测试文件/21 个测试通过

### Main Changes

- 新增 createIssueHandlers 工厂
- App.tsx 缩减到 3896 行

### Git Commits

| Hash | Message |
|------|---------|
| `66d15ed` | (see git log) |
| `c888431` | (see git log) |

### Testing

- [OK] npm test：14 files / 21 tests passed
- [OK] lint/build/Playwright passed

### Status

[OK] **Completed**

### Next Steps

- 继续抽取 goals/requirements/results handlers


## Session 18: 第十五轮：Goal handlers 抽取与进度联动测试

**Date**: 2026-12-09
**Task**: 第十五轮：Goal handlers 抽取与进度联动测试
**Branch**: `main`

### Summary

目标批量新增/更新/批量更新逻辑抽取到 app/handlers/goals.ts，状态与进度联动改为纯函数 applyGoalPatch 并加 3 个测试；App.tsx 降至 3837 行

### Main Changes

- 新增 createGoalHandlers 与 applyGoalPatch

### Git Commits

| Hash | Message |
|------|---------|
| `59c9231` | (see git log) |

### Testing

- [OK] npm test：15 files / 24 tests passed
- [OK] lint/build/Playwright passed

### Status

[OK] **Completed**

### Next Steps

- 继续抽取 requirements/tasks/members handlers


## Session 19: 第十六轮：需求 handlers 抽取

**Date**: 2026-12-09
**Task**: 第十六轮：需求 handlers 抽取
**Branch**: `main`

### Summary

原始需求新增/更新/删除逻辑抽取到 app/handlers/requirements.ts；App.tsx 降至 3813 行，15 个测试文件/24 个测试通过

### Main Changes

- 新增 createRequirementHandlers

### Git Commits

| Hash | Message |
|------|---------|
| `20727b8` | (see git log) |

### Testing

- [OK] npm test、lint、build 通过

### Status

[OK] **Completed**

### Next Steps

- 继续抽取 tasks 与 members handlers


## Session 20: 第十七轮：需求与任务 handlers 抽取

**Date**: 2026-12-09
**Task**: 第十七轮：需求与任务 handlers 抽取
**Branch**: `main`

### Summary

抽取 requirements 与 tasks handlers；App.tsx 降至 3790 行，15 个测试文件/24 个测试通过，E2E 通过

### Main Changes

- 新增 app/handlers/requirements.ts
- 新增 app/handlers/tasks.ts

### Git Commits

| Hash | Message |
|------|---------|
| `20727b8` | (see git log) |
| `4c1f13b` | (see git log) |

### Testing

- [OK] npm test、lint、build、Playwright 全部通过

### Status

[OK] **Completed**

### Next Steps

- 继续抽取成员/调度 handlers，或根据剩余轮次完成目标验收


## Session 21: 第十八轮：成员 handlers 抽取

**Date**: 2026-12-09
**Task**: 第十八轮：成员 handlers 抽取
**Branch**: `main`

### Summary

成员职级档案和在职状态更新逻辑抽取到 app/handlers/members.ts；App.tsx 降至 3785 行，测试 24 个保持通过

### Main Changes

- 新增 createMemberHandlers

### Git Commits

| Hash | Message |
|------|---------|
| `14e8db5` | (see git log) |

### Testing

- [OK] npm test、lint、build 通过

### Status

[OK] **Completed**

### Next Steps

- 完成最终验收；继续抽取调度逻辑可作为后续优化


## Session 22: M2-M7 全阶段最终验收

**Date**: 2026-12-09
**Task**: M2-M7 全阶段最终验收
**Branch**: `main`

### Summary

M2-M7 核心交付完成：认证持久化、测试、GitHub同步与审计、Gemini AI、文档部署、前端与服务端结构拆分；所有阶段 Trellis 已归档

### Main Changes

- 完成 issues/goals/requirements/tasks/members handlers 抽取
- 完成 SQLite 审计、AI usage、备份、Docker、CI、E2E

### Git Commits

| Hash | Message |
|------|---------|
| `14e8db5` | (see git log) |
| `4c1f13` | (see git log) |
| `20727b8` | (see git log) |

### Testing

- [OK] npm test：15 files / 24 tests passed
- [OK] npm run lint/build passed
- [OK] Playwright health E2E passed

### Status

[OK] **Completed**

### Next Steps

- bootstrap-guidelines 为可选规范维护任务，不属于 M2-M7 目标


## Session 23: 会议默认值、Markdown 与浏览器录音

**Date**: 2026-12-14
**Task**: 会议默认值、Markdown 与浏览器录音
**Branch**: `main`

### Summary

新建纪要默认周会/手动来源/当地当天；正文为 Markdown 纯文本并首行生标题；支持浏览器 MediaRecorder、本机下载及可用时 Web Speech 实时写入，不上传音频

### Main Changes

- 新增日期筛选不变，录入缺省为周会、手动、今天
- 增加直接录音、停止、试听和下载；浏览器支持时语音识别文本并入正文

### Git Commits

| Hash | Message |
|------|---------|
| `4046b8e` | (see git log) |

### Testing

- [OK] npm test：27 files / 60 tests passed
- [OK] npm run lint/build passed

### Status

[OK] **Completed**

### Next Steps

- 在支持的 Chromium 浏览器验收麦克风权限、实时识别和录音生命周期


## Session 24: 会议正文 Markdown 工具栏

**Date**: 2026-12-14
**Task**: 会议正文 Markdown 工具栏
**Branch**: `main`

### Summary

会议纪要正文增加 Markdown 格式工具栏，音频转写文本进入同一正文

### Main Changes

- 新增 Markdown 格式插入纯函数

### Git Commits

| Hash | Message |
|------|---------|
| `1a6f083` | (see git log) |

### Testing

- [OK] npm test：28 files / 66 tests passed
- [OK] lint/build passed

### Status

[OK] **Completed**

### Next Steps

- 浏览器验证工具栏焦点和麦克风行为


## Session 25: 统一会议板块视觉并合并成员登记

**Date**: 2026-12-17
**Task**: 统一会议板块视觉并合并成员登记
**Branch**: `main`

### Summary

会议板块重构为与其他工作台一致的 KPI/工具栏/台账/弹窗结构；将预登记手机号并入登记新成员流程，移除账号审批面板重复表单。

### Main Changes

- 会议板块统一工作台视觉结构并保留 Markdown、录音、导入与会话纪要能力
- 登记新成员统一采集成员资料与登录手机号，一次创建成员档案和预登记账号（绑定 memberId）
- 预登记接口增加 rejectExistingInvite 严格模式，账号审批面板新增刷新联动

### Git Commits

| Hash | Message |
|------|---------|
| `5857ee9` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：32 文件 / 91 用例通过
- [OK] npm run build 通过
- [OK] 隔离库浏览器冒烟：会议 CRUD/筛选/搜索/导入/ESC；成员登记成功、重复手机号、非法手机号、离职档案、非管理员权限

### Status

[OK] **Completed**

### Next Steps

- 可继续把预登记严格模式接入 API 路由层测试并补充端到端脚本


## Session 26: 移除演示与模拟功能

**Date**: 2026-12-17
**Task**: 移除演示与模拟功能
**Branch**: `main`

### Summary

按方案B删除重置数据、实时模拟、舞台演示按钮、帮助页模拟调用、AI 生成日报与巡检、示例预设和自动种子写入；吞吐图改用真实日报统计。

### Main Changes

- 删除重置 API/UI 与演示舞台、加油互动、帮助沙盒和 AI 模拟流程
- 移除示例预设与默认示例文本，使用日期工具替代硬编码演示日期
- 删除自动种子数据与 seed 文件，空库通过管理员初始化；测试改用内联 fixture

### Git Commits

| Hash | Message |
|------|---------|
| `72c0ac5` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：32 文件 / 91 用例通过
- [OK] npm run build 通过
- [OK] 浏览器冒烟：全新空库可初始化管理员且 12 个视图正常；现有库无演示入口

### Status

[OK] **Completed**


## Session 27: 手机号展示脱敏处理

**Date**: 2026-12-17
**Task**: 手机号展示脱敏处理
**Branch**: `main`

### Summary

新增手机号脱敏工具；登录目录、账号审批、个人设置、提示文案与配置导出均隐藏完整手机号；公开目录接口返回脱敏号码。

### Main Changes

- 新增 maskChinaMobile 工具并覆盖公开团队目录接口
- 登录页、账号审批面板、个人设置与 Toast 提示改为脱敏展示，表单仅接受新手机号输入

### Git Commits

| Hash | Message |
|------|---------|
| `77a0e91` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：32 文件 / 93 用例通过
- [OK] npm run build 通过
- [OK] 浏览器冒烟：登录目录、账号面板、个人设置均展示脱敏手机号

### Status

[OK] **Completed**


## Session 28: 修复会议直接录音权限提示

**Date**: 2026-12-17
**Task**: 修复会议直接录音权限提示
**Branch**: `main`

### Summary

将麦克风 Permission denied 转为中文可操作指引，区分安全上下文/无设备/占用/中断场景，失败时清理媒体流；保留文件导入回退。

### Main Changes

- 新增 describeMicrophoneError 与单元测试
- 会议录音失败时清理媒体流并展示中文错误提示

### Git Commits

| Hash | Message |
|------|---------|
| `d330190` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：33 文件 / 96 用例通过
- [OK] npm run build 通过
- [OK] 浏览器冒烟：拒绝权限显示中文指引；授权麦克风可录音并停止生成录音文件

### Status

[OK] **Completed**


## Session 29: 接入 Motion 工作台动效

**Date**: 2026-12-17
**Task**: 接入 Motion 工作台动效
**Branch**: `main`

### Summary

参考 Motion 与 BoardUI motion 规范，为视图切换、侧栏布局指示器、驾驶舱 KPI、会议列表与弹窗、命令面板、Toast 加入克制动效，并使用 reducedMotion=user。

### Main Changes

- App 接入 MotionConfig、视图淡入、侧栏 layoutId 指示器与 KPI 交错入场/悬停
- 会议列表/弹窗/录音错误与命令面板/Toast 增加 AnimatePresence 转场

### Git Commits

| Hash | Message |
|------|---------|
| `80d8161` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：33 文件 / 96 用例通过
- [OK] npm run build 通过
- [OK] Playwright：视图透明度过渡、侧栏指示器位移、弹窗与命令面板退出卸载、固定弹窗定位正常

### Status

[OK] **Completed**


## Session 30: 需求登记原话 Markdown 优先与 AI 标题

**Date**: 2026-12-18
**Task**: 需求登记原话 Markdown 优先与 AI 标题
**Branch**: `main`

### Summary

原始需求登记改为 Markdown 主体编辑器与辅助信息侧栏，移除手工标题；提交时调用 AI 总结标题，失败回退完整第一句话。

### Main Changes

- 新增 AI 需求标题接口与客户端方法、第一句回退工具和测试
- 需求登记弹窗改为会议同款 Markdown 编辑器结构与共享 fde-md-editor 样式

### Git Commits

| Hash | Message |
|------|---------|
| `c197c9f` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：34 文件 / 102 用例通过
- [OK] npm run build 通过
- [OK] 浏览器冒烟：AI 成功使用总结标题；AI 503 回退首句标题；无标题输入框

### Status

[OK] **Completed**


## Session 31: 生产部署加固

**Date**: 2026-12-18
**Task**: 生产部署加固
**Branch**: `main`

### Summary

按部署审查建议补齐上线阻断项：Docker 上下文隔离与健康检查、首次管理员初始化兼容备用口令、安全响应头、登录失败限流、在线备份校验与保留策略、OpenCode 可用性健康标志、CI E2E/Docker 验证，并更新文档。

### Main Changes

- 新增 .dockerignore、登录限流模块、SQLite 在线备份校验与保留策略、文档与环境变量更新
- 修复 FDE_ADMIN_PASSCODE 阻止空库首次初始化；安全响应头与 health AI 探测
- 扩展 E2E 请求用例并增加 CI Docker 构建/健康验证 job

### Git Commits

| Hash | Message |
|------|---------|
| `d84623a` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：36 文件 / 109 用例通过
- [OK] npm run build 通过
- [OK] npm run test:e2e：2 用例通过
- [OK] 质量清单测试与 compose config 通过
- [OK] 临时生产服务验证安全头/无 X-Powered-By/aiConfigured false/登录 429+Retry-After

### Status

[OK] **Completed**


## Session 32: 优化登录页：图形验证码、移除团队目录、+86 前缀

**Date**: 2026-12-18
**Task**: 优化登录页：图形验证码、移除团队目录、+86 前缀
**Branch**: `main`

### Summary

登录页改为居中单列卡片；新增一次性 PNG 图形验证码并在登录接口校验；移除团队账号目录展示及未认证目录数据；手机号输入固定 +86 前缀并删除示例提示；补齐 Dockerfile HEALTHCHECK。须避免与并发任务 12-18-constitution-optimization 的未跟踪文件冲突。

### Main Changes

- 新增 PNG 图形验证码服务/SQLite 表/GET 接口与登录校验、错误刷新
- AuthScreen 单列布局、手机号 +86 PhoneInput、验证码 UI；移除目录 UI/接口/类型/状态
- 补齐 Dockerfile HEALTHCHECK；更新 API/数据库/测试/排障文档

### Git Commits

| Hash | Message |
|------|---------|
| `af9cc8d` | (see git log) |

### Testing

- [OK] npm run lint 通过
- [OK] npm test：37 文件 / 114 用例通过
- [OK] npm run build 通过
- [OK] npm run test:e2e：2 用例通过
- [OK] 浏览器：无目录、+86 前缀、验证码 PNG 加载/刷新、使用有效验证码登录成功

### Status

[OK] **Completed**
