# M6 技术设计：文档与部署

## 1. README 结构

```
# FDE-ds 效能工作台
## 概览 / 截图
## 技术栈
## 运行时要求（Node >= 22，推荐 24；Bun 不支持）
## 快速开始（npm install / npm run dev）
## 环境变量
## 数据库与管理初始化
## 测试
## 构建与生产启动
## 目录结构
## 常见问题
```

## 2. Dockerfile

- 多阶段：deps → build → runtime。
- runtime：`node:24-alpine`，`USER node`，`VOLUME /app/data`。
- `HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:3000/api/health')..."`。

## 3. health 扩展

```json
{
  "ok": true,
  "engine": "sqlite",
  "migrationVersion": "005",
  "githubConfigured": false,
  "aiConfigured": true
}
```

## 4. 日志

`src/server/log.ts`：`log.info/warn/error({ event, requestId, ... })`，JSON 行输出。

## 5. CI

job：checkout → setup-node 24 → npm ci → lint → test → build → （可选）docker build。