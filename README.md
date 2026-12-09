# FDE 效能工作台

团队 FDE 项目交付、任务、目标、知识与绩效工作台。

## 运行时要求

- Node.js >= 22，推荐 Node.js 24（见 `.nvmrc`）。
- 项目使用 Node 原生 `node:sqlite`；Bun 1.3 不支持该模块，不要使用 Bun 启动服务。
- 数据库默认位于 `data/fde.db`，也可通过 `SQLITE_DB_PATH` 指定。

## 本地启动

```bash
nvm use
npm install
npm run check:runtime
npm run dev
```

默认地址：<http://localhost:3000>。若 3000 被占用，可执行 `npm run dev -- -p 3100`。

## 验证与构建

```bash
npm run lint
npm run build
npm run start
```

## 环境变量

复制 `.env.example` 为 `.env.local`。管理员初始化、GitHub、Gemini 和 SQLite 配置见该文件及后续部署文档。

## 已知迁移注意事项

`src/data/initialFdeState.ts` 是 SQLite 初始种子数据；它曾在 Next.js 迁移提交 `607c21c` 中被误删，当前已恢复并纳入版本控制。