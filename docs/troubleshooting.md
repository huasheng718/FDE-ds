# 故障排查

## node:sqlite 不可用
使用 Node.js 22+，执行 `nvm use` 与 `npm run check:runtime`。

## 登录刷新丢失
生产必须 HTTPS；通过反向代理访问时设置 `FDE_COOKIE_SECURE=true` 并转发 `Host`/`X-Forwarded-Proto`。本地确认 `FDE_COOKIE_SECURE=auto`（纯 HTTP 不要设 `true`）。

## 登录返回 429
登录失败过多会触发 15 分钟内存限流（同 IP+手机号 5 次、同 IP 20 次）；等待 `Retry-After` 秒后重试，或从反向代理/网关确认来源 IP。多实例/公网部署请在网关增加额外限流。

## 数据库不可写 / 数据未持久化
确认 `SQLITE_DB_PATH`（默认 `data/fde.db`）的父目录可写，并在 Docker 中挂载 `/app/data` 持久化卷。

## 备份失败或恢复
执行 `npm run db:backup`，确认输出包含 `integrity_check=ok`；恢复前先停止服务并把备份文件复制回 `SQLITE_DB_PATH`。`--retain N` 会删除较早的备份目录，按保留周期谨慎设置。

## AI 未配置 / 不可用
确认 `OPENCODE_BIN` 对应可执行文件存在且 `OPENCODE_MODEL` 可用；`GET /api/health` 的 `aiConfigured` 会反映二进制是否可发现。未配置时 AI 接口返回 503 属于预期，需求登记标题会回退为描述第一句话。

## 无法进入管理员初始化
确认当前数据库没有带密码的用户且 `admin_claimed` 未设置；`FDE_ADMIN_PASSCODE` 不会阻止空库首次初始化。初始化完成后该接口会锁定，如需重置请按受控流程处理数据库。

## Docker 构建带入本地数据/镜像过大
确认使用仓库 `.dockerignore`；不要将 `data/`、`.env.local` 放入构建上下文。


## 图形验证码错误或加载失败
图形验证码 5 分钟有效且只能使用一次；错误、过期或提交登录后需要重新点击图片/刷新按钮获取新验证码。若加载失败，确认数据库可写后点击「点击重试」。
