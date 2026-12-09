# M2 技术设计：认证与持久化可靠性

## 1. Cookie 会话策略

```ts
function resolveCookieSecure(req: NextRequest): boolean {
  const mode = (process.env.FDE_COOKIE_SECURE ?? 'auto').toLowerCase();
  if (mode === 'true') return true;
  if (mode === 'false') return false;
  return req.headers.get('x-forwarded-proto') === 'https' || req.nextUrl.protocol === 'https:';
}
```

- `attachSessionCookie`：始终设置 Cookie；`Secure` 由 `resolveCookieSecure` 决定；`SameSite` = secure ? 'None' : 'Lax'；移除 `Partitioned`（HTTP 下无意义）。
- `clearSessionCookie` 同步调整。
- 新增 env：`FDE_COOKIE_SECURE`（auto|true|false）、`FDE_TRUST_PROXY`（true 时信任 `x-forwarded-proto`）。

## 2. 统一认证守卫

```ts
// src/server/http/authGuard.ts
export function readCredential(req): { token?: string; source: 'cookie'|'bearer' } 
export function requireUser(req): AuthUser  // throws UnauthorizedError
export function requireRole(user, roles: UserRole[]): void
```

- 解析顺序：`Authorization: Bearer` 优先，其次 Cookie `fde_session`。
- 校验 token 是否过期、是否被 revoke（现有 sessions 表）。
- route.ts 统一 `try { const user = requireUser(req) } catch (e) { return respond401() }`。

## 3. 持久化状态机

App 内：
```ts
const [persistStatus, setPersistStatus] = useState<'idle'|'saving'|'saved'|'failed'>('idle');
```

- 变更 → 120ms debounce → `POST /api/workspace/commit`。
- 失败 → retry(2^n * 500ms) 最多 3 次 → Toast `保存失败，已重试 3 次`。
- 请求体增加 `clientVersion: number`；服务端 `workspaces` 表增加 `version` 列，拒绝小于当前版本的写入并返回 409。
- `beforeunload`：`if (persistStatus === 'saving' || persistStatus === 'failed') e.preventDefault()`。

## 4. 迁移系统

- 目录 `src/server/migrations/*.sql`。
- `schema_migrations(version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`。
- 启动时：`SELECT version FROM schema_migrations` → 对比目录 → 事务内执行缺失迁移 → 插入记录。
- 现有 `initSchema` 内容抽取为 `001_initial_schema.sql`，但保留 `PRAGMA` 设置在执行器内。
- 迁移失败：ROLLBACK + 抛出 `MigrationError(version, cause)`。

## 5. 备份脚本

`scripts/db-backup.mjs`：解析 `SQLITE_DB_PATH`，`fs.cp` db/wal/shm 到 `data/backups/YYYYMMDD-HHmmss/`，输出路径。

## 6. 兼容性

- 现有前端 Bearer 流保持可用（M2 不删除 token 机制）。
- 现有已部署 db 通过 `001` 迁移兼容。