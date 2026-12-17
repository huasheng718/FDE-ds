# 移除演示与模拟功能

## Goal

按方案 B 彻底删除工程中的演示/模拟功能，避免生产使用中出现假数据、假控制项和误清库风险。

## Requirements

- R1 删除重置数据功能：UI（桌面/移动端）、App handler、客户端 API、`/api/workspace/reset` route、`resetWorkspaceInDb`、帮助手册及 API 文档相关条目。
- R2 删除实时模拟：`autoLiveStreaming` 字段/默认值/设置项、`isLiveStreaming` 状态、定时器、初始硬编码空间事件、`emitLivePulse`、命令面板入口、顶栏切换按钮；删除硬编码 `throughputSeries`，改为由真实日报数据计算近 10 日提交序列。
- R3 删除舞台演示互动：`运送晶石`、`推进一次`、成员`加油`（含 props、状态、按钮、动画 CSS 与 App 回调）。
- R4 删除帮助页 MCP「模拟调用」与本地恒定 200/403 假响应。
- R5 删除 AI 演示流程：`AI 生成今日日报`、`handleGenerateAiAgentReports`、所有 Agent「巡检一次/立即执行一次巡检/巡检」入口与 `handleRunAiAgentCycle`；清理传递 props 与按钮。
- R6 删除示例预设与默认示例文本：需求快速填充、Issue 示例、日报示例预设与默认预填文本；硬编码 `2026-12-06`/`12-06` 改为当天/动态日期。
- R7 删除自动种子写入：`getDb()` 不再自动写入演示 workspace/users；删除 seed 数据文件与相关脚本/文档/测试中的演示种子；测试改写为不依赖自动种子数据。
- R8 验证：`npm run lint`、`npm test`、`npm run build` 通过；浏览器冒烟覆盖空库启动、各视图无演示入口、基础新增流程可用。

## Acceptance Criteria

- [x] 全仓库不再出现 `重置数据`、`实时模拟`、`运送晶石`、`推进一次`、`模拟调用`、`AI 生成今日日报` 等演示 UI 文案或入口。
- [x] `/api/workspace/reset` 与 `resetWorkspaceInDb` 被删除；`autoLiveStreaming` 从类型、默认配置与设置 UI 中消失。
- [x] 新库启动不自动写入 demo 数据或 demo 用户。
- [x] 原有真实功能（需求/任务/目标/日报/会议/成员/账号/知识/Issue）保持可用，`npm run lint`、`npm test`、`npm run build` 均通过。

## Verification

- `npm run lint` passed.
- `npm test` passed (32 files / 91 tests; database/auth tests no longer depend on auto-seeded demo data).
- `npm run build` passed.
- Browser smoke against a fresh empty SQLite database: admin bootstrap succeeded; all 12 views rendered without errors; no demo buttons/labels or route references.
- Browser smoke against existing populated database: all views rendered; zero demo controls/labels; only pre-existing favicon 404 console noise.
