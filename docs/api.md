# API 概览

## 健康检查
`GET /api/health`：返回 SQLite、OpenCode CLI 可发现状态与 GitHub 配置状态。

## 认证与账号
- `GET /api/auth/captcha`：生成一次性图形验证码（PNG data URL、5 分钟有效、`Cache-Control: no-store`）
- `POST /api/auth/bootstrap`
- `POST /api/auth/login`（需同时提交 `captchaId` 与 `captchaCode`；错误或过期返回 400 `CAPTCHA_INVALID`）
- `POST /api/auth/logout`
- `GET /api/auth/session`（仅返回登录状态与设置，不返回团队目录）
- `POST /api/auth/register`
- `POST /api/auth/change-password`
- `GET /api/auth/accounts`、`POST /api/auth/accounts`
- `PATCH /api/auth/accounts/:id`
- `GET /api/auth/sessions`、`DELETE /api/auth/sessions`
- `DELETE /api/auth/sessions/:id`
- `PATCH /api/profile`

## 设置
- `PUT /api/settings`、`POST /api/settings`

## 工作区
- `GET /api/workspace`
- `POST /api/workspace/commit`

## 知识库（数据源：fde-agent GitLab 仓库）
- `GET /api/knowledge/sync`：返回最近同步状态、`GITLAB_TOKEN` 是否已配置、仓库名（登录用户）
- `POST /api/knowledge/sync`：立即从 `ai/fde-agent` 同步知识文档到 `knowledge_layers`（仅 lead/admin）
- `POST /api/knowledge`：在 fde-agent 仓库新建知识文档并同步刷新（bp_viewer 只读禁止）；同步服务端启动后每隔 `FDE_KNOWLEDGE_SYNC_INTERVAL_MINUTES`（默认 30）分钟自动执行，`FDE_KNOWLEDGE_SYNC_ENABLED=false` 可关闭
- 文档贡献人取 fde-agent 仓库文件的最近提交作者（GitLab 账号），再经成员管理中的 GitLab 账号映射解析为成员；未映射时显示 GitLab 账号
- `PATCH /api/members/:id/gitlab`：成员管理设置 `gitlabUsername` 映射（仅 lead/admin）

## 蜂一钉钉日报同步（钉钉群「FDE产品工程师」）
- `GET /api/dingtalk/daily-report-sync`：返回最近一次同步状态（仅登录用户）
- `POST /api/dingtalk/daily-report-sync`：立即触发同步（仅 lead/admin），按消息 ID 去重，未登记成员按钉钉 openId 自动临时建档
- 进程内定时任务每天 09:00（Asia/Shanghai）自动执行；服务重启后若当日尚未执行会在 09:00 后补跑一次；可通过 `FDE_DINGTALK_SYNC_ENABLED=false` 关闭

## AI
- `GET /api/ai/usage`（lead/admin）
- `POST /api/ai/requirement-title`（提交需求时生成标题，失败由客户端回退第一句话）
- `POST /api/ai/requirement-analyze`
- `POST /api/ai/requirement-to-tasks`
- `POST /api/ai/daily-report-summary`
- `POST /api/ai/issue-analysis`

## GitHub
- `POST /api/repositories/sync`（branch → commit → PR）
- `GET /api/repositories/validate`
- `POST /api/repositories/branch`
- `POST /api/repositories/commit`
- `POST /api/repositories/pull-request`
- `GET /api/repositories/pull-request/:number`
- `POST /api/repositories/pull-request/:number/merge`

所有写请求需要登录；Cookie 会话写请求还需同源 CSRF 头。
