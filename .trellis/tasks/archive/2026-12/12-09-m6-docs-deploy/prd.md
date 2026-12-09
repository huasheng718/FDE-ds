# M6 文档、CI 与部署

## Goal

补齐全套项目文档与部署能力，让新成员能独立完成本地启动、生产部署、故障排查，并让 CI 成为合并门禁。

## Background

- 仓库无 README、无部署文档、无 API 文档、无环境变量说明。
- 已知部署陷阱：必须 Node >= 22（`node:sqlite`）、需要写 `data/`、Cookie 与 HTTPS 配置。
- 当前只有 lint，无 CI。

## Requirements

### R1 文档
- `README.md`：简介、技术栈、运行时要求、本地启动、环境变量、数据库初始化、管理员初始化、测试、构建、目录结构、常见问题。
- `docs/architecture.md`：分层（app/api → server → db）、数据流、关键模块。
- `docs/deployment.md`：Node 24、反向代理、HTTPS、SQLite 持久卷、备份、健康检查、回滚。
- `docs/environment.md`：全部 env 表格（必填/可选/默认/敏感）。
- `docs/api.md`：14+ AI/GitHub 新路由的请求响应说明。
- `docs/database.md`：表清单、迁移机制、备份恢复。
- `docs/troubleshooting.md`：`node:sqlite` 报错、端口占用、Cookie 不生效、迁移失败。

### R2 CI
- `.github/workflows/ci.yml`：lint → test → build，PR 与 main push 触发。
- 可选 `release.yml`：打 tag 时产出构建说明。

### R3 部署
- 提供 `Dockerfile`（node:24-alpine + 非 root 用户 + `data/` volume）。
- 提供 `docker-compose.yml`（app + 可选 caddy 反代）。
- 提供 `scripts/healthcheck.sh`。
- 部署文档包含 Nginx/Caddy 示例配置。

### R4 可观测性
- `/api/health` 扩展返回：db 状态、迁移版本、GitHub 是否配置、AI 是否配置（布尔，不含密钥）。
- 结构化日志（JSON），错误带 requestId。

## Acceptance Criteria

- [ ] 新人仅按 README 即可在 10 分钟内跑起来。
- [ ] `docs/environment.md` 覆盖所有实际读取的 env。
- [ ] CI 在 PR 上运行并通过。
- [ ] `docker compose up` 后 `curl localhost/api/health` 返回 200 且含配置状态。
- [ ] 部署文档中的每个命令可直接复制执行。
- [ ] `/api/health` 不泄漏任何密钥。

## Notes

- 文档与实现同步：任何 PR 改 API/env 必须同步文档，CI 可加检查（可选）。