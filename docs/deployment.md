# 部署说明

## 要求
- Node.js 22+，推荐 24。
- `data/` 必须是可写持久化目录。
- 生产环境使用 HTTPS，并设置 `FDE_COOKIE_SECURE=true`。

## 构建启动
```bash
npm ci --legacy-peer-deps
npm run lint
npm run build
npm run start
```

## 环境变量
复制 `.env.example`，按需配置 SQLite、Cookie、GitHub 与 Gemini。

## 健康检查
`GET /api/health` 应返回 HTTP 200。