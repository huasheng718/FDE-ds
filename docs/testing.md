# 测试说明

`npm test` 使用 Vitest 运行服务端契约与集成测试。数据库相关测试使用临时 SQLite（`SQLITE_DB_PATH` 指向临时目录），不会读写 `data/fde.db`。当前覆盖：

- Node 运行时契约
- GitHub 客户端鉴权、成功和错误响应
- GitHub 仓库地址解析与复合同步参数
- OpenCode 配置、限流、用量记录与可执行文件发现
- AI usage 权限、查询与统计
- 认证账号流转、登录失败限流、密码/会话与管理员初始化
- 手机号脱敏、需求标题 AI 回退与 AI 需求标题接口
- 图形验证码生成、一次性校验/过期与登录验证码接入
- 录音权限错误映射
- 数据库模块与在线备份脚本
- 项目引用统计、生命周期规则（删除/停用/归档）与 `lifecycleStatus` 持久化
- `/api/health` 响应契约
- `scripts/healthcheck.mjs` 的 JSON 契约与退出码
- 质量清单与行数棘轮
- 知识库 fde-agent GitLab 同步（Markdown 解析、目录映射、同步与写回、API 路由权限）

`npm run quality:check` 按 `scripts/quality-baseline.json` 检查：新增超过 500 行的文件或基线文件行数增长会失败；现有基线文件只允许缩小。

生产构建验证：`npm run lint && npm run build`。

E2E 使用 `npm run test:e2e`（Playwright 请求级用例）：先 `npm run build`，自动在 `3101` 端口启动生产包并验证健康接口、制度文档静态资源与未认证 API 保护。CI 已纳入质量棘轮、lint、单测、构建、E2E，以及 Docker 镜像构建与容器健康检查。
