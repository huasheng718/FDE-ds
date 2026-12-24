# 数据库说明

本地使用 Node.js 内置 `node:sqlite`，文件默认为 `data/fde.db`，可通过 `SQLITE_DB_PATH` 指定。

## 表结构

- `app_meta`：初始化标记（如 admin_claimed）
- `users` / `sessions` / `user_settings`：认证与设置
- 领域表：`projects`、`members`、`ai_agents`、`tasks`、`daily_reports`、`requirements`、`issues`、`work_goals`、`okr_nodes`、`performance_records`、`member_dossiers`、`notifications` 等
- `issue_sync_events`：Issue 与 GitHub 同步审计事件
- `dingtalk_sync_state`：蜂一钉钉日报同步单行状态（最近运行时间、结果、归集份数、新增临时成员数、时间窗口）
- 知识库数据源：`knowledge_layers.items` 由 fde-agent GitLab 仓库（`业务/制度规范`→norms、`工程资产/代码仓`→repos 等 10 个目录）同步，同步状态存于 `app_meta.knowledge_sync_state`；`members.gitlab_username` 保存成员与 GitLab 账号的映射（用于解析文档提交作者）
- `ai_usage`：AI 调用与耗时记录
- `captcha_challenges`：一次性图形验证码哈希与过期时间（使用后立即删除）

## 迁移

`getDb()` 启动时执行 `CREATE TABLE IF NOT EXISTS`，并对旧库做列级兼容迁移（`issues.commit_sha` / `pr_number`、`projects.lifecycle_status DEFAULT 'active'` 等）。

## 备份与恢复

```bash
npm run db:backup
```

备份通过 `node:sqlite` 在线备份 API 写入 `data/backups/<timestamp>/fde.db`（单文件一致性快照），生成后执行 `PRAGMA integrity_check`。使用 `npm run db:backup -- --retain 14` 可只保留最近 14 份备份。恢复时停止服务并把备份 `fde.db` 复制回 `SQLITE_DB_PATH` 对应路径，再启动服务验证；建议定期做恢复演练。

## 代码组织

- `src/server/db.ts`：连接、建表、工作区快照
- `src/server/audit.ts`：Issue 同步审计写入
- `src/server/repositories/issuesRepository.ts`：Issue 读写映射
