# 环境变量

| 变量 | 必需 | 默认 | 说明 |
|---|---:|---|---|
| SQLITE_DB_PATH | 否 | `data/fde.db` | SQLite 文件路径；父目录必须可写 |
| FDE_COOKIE_SECURE | 否 | `auto` | Cookie Secure 策略：`auto` 按 HTTPS/`X-Forwarded-Proto` 自动判断；生产 HTTPS 设 `true`；纯 HTTP 不要设 `true` |
| FDE_ADMIN_PASSCODE | 否 | 空 | 管理员/负责人的备用登录口令（不是首次初始化口令；空库仍通过初始化界面创建管理员） |
| OPENCODE_BIN | 否 | `opencode` | AI 功能使用的 OpenCode CLI 可执行文件；不存在时 AI 接口返回 503 |
| OPENCODE_MODEL | 否 | `dhf/dhf-flash` | OpenCode 使用的模型 |
| OPENCODE_TIMEOUT_MS | 否 | `60000` | 单次 AI 调用超时毫秒数 |
| GITHUB_TOKEN | 否 | 空 | GitHub 服务端 Token（Issue 同步/仓库操作） |
| GITHUB_API_BASE_URL | 否 | `https://api.github.com` | GitHub API 地址（可指向 GitHub Enterprise） |
| HEALTHCHECK_URL | 否 | `http://127.0.0.1:3000/api/health` | 仅 `scripts/healthcheck.mjs` 使用 |

安全相关：应用已配置基础安全响应头；`FDE_COOKIE_SECURE=true` 只能在 HTTPS 反向代理后使用。登录失败限流为进程内内存实现（单实例），多实例部署请在网关层增加分布式限流。
