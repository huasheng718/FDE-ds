# 故障排查

## node:sqlite 不可用
使用 Node.js 22+，执行 `nvm use` 与 `npm run check:runtime`。

## 登录刷新丢失
生产必须 HTTPS；本地确认 `FDE_COOKIE_SECURE=auto`。

## 数据库不可写
确认 `data/` 或 `SQLITE_DB_PATH` 的父目录可写。

## AI 未配置
设置 `GEMINI_API_KEY` 后重启服务；未配置时 AI 接口返回 503 属于预期。