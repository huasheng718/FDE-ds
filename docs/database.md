# 数据库说明

本地使用 Node.js 内置 `node:sqlite`，文件默认为 `data/fde.db`，可通过 `SQLITE_DB_PATH` 指定。

## 表结构

- `app_meta`：初始化标记（如 admin_claimed）
- `users` / `sessions` / `user_settings`：认证与设置
- 领域表：`projects`、`members`、`ai_agents`、`tasks`、`daily_reports`、`requirements`、`issues`、`work_goals`、`okr_nodes`、`performance_records`、`member_dossiers`、`notifications` 等
- `issue_sync_events`：Issue 与 GitHub 同步审计事件
- `ai_usage`：AI 调用与耗时记录

## 迁移

`getDb()` 启动时执行 `CREATE TABLE IF NOT EXISTS`，并对 `issues` 表做列级兼容迁移（`commit_sha`、`pr_number`）。

## 备份与恢复

```bash
npm run db:backup
```

备份写入 `data/backups/<timestamp>/`，包含 `fde.db`、`-wal`、`-shm`。恢复时停止服务后把备份文件复制回原路径即可。

## 代码组织

- `src/server/db.ts`：连接、建表、工作区快照
- `src/server/audit.ts`：Issue 同步审计写入
- `src/server/repositories/issuesRepository.ts`：Issue 读写映射
