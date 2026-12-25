# 部署说明

## 运行要求

- Node.js 22+，推荐 24（见 `.nvmrc`）。
- `data/`（或 `SQLITE_DB_PATH` 指定位置）必须可写并持久化。
- 生产环境通过 HTTPS 访问，TLS 在反向代理层终止；设置 `FDE_COOKIE_SECURE=true`。
- 不要将 `.env.local`、`data/fde.db` 或备份目录提交到版本库或打进镜像。仓库的 `.dockerignore` 已排除这些内容。

## 首次初始化

1. 新数据库为空时，访问工作台进入「管理员初始化」界面（也可调用 `POST /api/auth/bootstrap`）。
2. 创建管理员手机号与密码（至少 6 位）；初始化完成后 bootstrap 接口会锁定。
3. `FDE_ADMIN_PASSCODE` 是管理员/负责人的备用登录口令，**不是**首次初始化口令；即使配置了它，空库仍可完成首次管理员初始化。

## 环境变量

复制 `.env.example` 为 `.env.local` 并按需填写；完整说明见 [environment.md](./environment.md)。

- AI：依赖 OpenCode CLI（`OPENCODE_BIN` / `OPENCODE_MODEL` / `OPENCODE_TIMEOUT_MS`）；未安装或不可用时 AI 接口返回 503，需求登记标题自动回退为描述完整第一句话，其余主工作台功能不受影响。`GET /api/health` 的 `aiConfigured` 反映可执行文件是否可在 `PATH`（或绝对路径）发现。
- GitHub 集成（可选）：`GITHUB_TOKEN`、`GITHUB_API_BASE_URL`。
- 登录保护：登录接口对同一 IP + 手机号 15 分钟内 5 次失败、同一 IP 20 次失败进行内存限流并返回 `429` + `Retry-After`。多实例部署或公网暴露时，请在反向代理/网关层额外配置限流；确保反向代理覆盖（而非透传）客户端 `X-Forwarded-For`。

## 构建与启动

```bash
npm ci --legacy-peer-deps
npm run lint
npm test
npm run build
npm run test:e2e   # 需已构建；Playwright 请求用例，不需要浏览器二进制
npm run start
```

- 服务默认监听 `0.0.0.0:3000`。
- 健康检查：`GET /api/health` 返回 200；`HEALTHCHECK_URL=http://127.0.0.1:3000/api/health npm run healthcheck`（脚本校验 JSON `ok === true` 且 `engine === 'sqlite'`，超时 5 秒）。
- 安全响应头：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy: camera=(), microphone=(self), geolocation=()`，并关闭 `X-Powered-By`。HSTS 由 HTTPS 反向代理设置。
- 生产反向代理需转发 `Host` 与 `X-Forwarded-Proto`，并仅暴露 HTTPS。

## Docker / Compose

生产部署使用 [docker-compose.yml](../docker-compose.yml) + [.env.production.example](../.env.production.example)：

```bash
cp .env.production.example .env.production   # 填写 GITLAB_TOKEN 等（已 gitignore，不要提交）
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production ps           # 查看状态
docker compose --env-file .env.production --profile backup up -d   # 可选：启用每日定时备份容器
```

- 容器只绑定 `127.0.0.1:3000`（`FDE_HOST_PORT` 可改），由宿主机上的 HTTPS 反向代理（Caddy/Nginx）对外提供访问；反向代理需转发 `Host`、`X-Forwarded-Proto` 与 `X-Forwarded-For`。
- 镜像以非 root 用户 `node` 运行，命名卷 `fde-data` 持久化 `/app/data`（SQLite 与备份）；Dockerfile 与 compose 均配置 `HEALTHCHECK`（调用 `scripts/healthcheck.mjs`）。
- `FDE_COOKIE_SECURE` 默认 `true`，仅在 HTTPS 反向代理后可用；本机 HTTP 验证设 `FDE_COOKIE_SECURE=false`。
- 钉钉日报同步（蜂一）需要容器内可执行的 `dws` CLI 与已登录的钉钉 profile（`~/.dws`）；未提供时会记录同步失败，不影响其他功能。知识库同步只需 `GITLAB_TOKEN`。
- `opencode` CLI 未包含在镜像中；需要 AI 能力时请在运行环境中提供可执行文件与配置，否则按上文降级。
- 日志使用 `json-file` 驱动并限制单文件 10MB×5 份，避免容器日志写满磁盘。
- `.dockerignore` 排除 `data/`、`.env*`、`node_modules`、`.next`、测试缓存等本地内容，避免把本地数据库/密钥打进镜像。
- 不提交 `.env.production`、`.env` 或任何包含 token 的文件；模板 `.env.production.example` 可以纳入版本库。
- CI 的 `docker` job 会执行镜像构建并启动容器检查 `/api/health`；本地需 Docker 守护进程运行。

## 知识库同步（fde-agent）

知识模块的数据源为 GitLab 仓库 `https://git.dahuangf.com/ai/fde-agent.git`（6 大类 / 10 子目录）。需要在运行环境配置：

```bash
GITLAB_TOKEN=<PAT，需 api/read_repository/write_repository 权限>
GITLAB_BASE_URL=https://git.dahuangf.com
GITLAB_KNOWLEDGE_PROJECT=ai/fde-agent
FDE_KNOWLEDGE_SYNC_ENABLED=true
FDE_KNOWLEDGE_SYNC_INTERVAL_MINUTES=30
```

服务启动后延迟 5 秒首次同步，之后按间隔轮询；知识页的「同步 fde-agent」按钮（lead/admin）和「新建 / 录入文档」都会调用仓库 API。未配置 `GITLAB_TOKEN` 时自动跳过同步并保留现有数据。

## 数据备份、保留与恢复

```bash
npm run db:backup                         # 创建一致性快照，默认保留全部历史备份
npm run db:backup -- --retain 14          # 仅保留最近 14 份备份
```

- 备份使用 SQLite 在线备份 API 写入 `data/backups/<timestamp>/fde.db`，创建后执行 `PRAGMA integrity_check`。
- 建议定时频率：每日一次（低峰期），保留周期至少 14 天；可参考：
  ```cron
  0 2 * * * cd /path/to/FDE-ds && npm run db:backup -- --retain 14 >> data/backup.log 2>&1
  ```
- 恢复演练：停止服务 → 将备份 `fde.db` 复制到 `SQLITE_DB_PATH` 位置 → 启动服务 → 检查 `/api/health` 与登录/列表数据 → 记录演练结果。备份文件不要与数据库放在同一故障域之外未同步的位置，生产环境应再复制到外部存储。

## 监控与上线检查清单

- [ ] HTTPS 生效，`FDE_COOKIE_SECURE=true`，刷新页面登录状态保持。
- [ ] 外部探活定时请求 `/api/health`（示例：每 5 分钟），失败告警；同时监控磁盘空间与备份任务日志。
- [ ] 首次管理员初始化成功，可登录并创建需求/任务/会议等数据。
- [ ] `data/` 位于持久化卷；手动执行一次备份并完成一次恢复演练。
- [ ] 可选集成（OpenCode CLI / GitHub Token）按需配置并验证降级提示。
- [ ] 登录限流在反向代理/网关层也有额外保护；生产不暴露开发端口，不保留本地 `.env.local` 或示例数据库到镜像。
