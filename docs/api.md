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
