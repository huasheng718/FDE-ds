# Database Guidelines

## Engine and Connection

- Use Node's built-in `node:sqlite` (`DatabaseSync`); there is no ORM.
- Open the database through `getDb()` in `src/server/db.ts`. It caches the singleton on `globalThis.__fdeSqliteDb` and resolves the path from `SQLITE_DB_PATH` or `data/fde.db`.
- Never open a second connection with a hardcoded path. Runtime data belongs under the configured DB path; tests use a temporary path.

## Tests

- Set `SQLITE_DB_PATH` to a file created with `fs.mkdtempSync(...)` before the first `getDb()` call, and reset `(globalThis as { __fdeSqliteDb?: unknown }).__fdeSqliteDb = undefined` between tests.
- Clean up the temp directory in `afterEach`/`afterAll`; never read or write `data/fde.db` from tests. See `tests/auth-account-flow.test.ts` for the established pattern.

## Schema and Migrations

- Define new tables in `src/server/database/schema.ts` with `CREATE TABLE IF NOT EXISTS`.
- `getDb()` applies additive compatibility migrations with `PRAGMA table_info(...)` + `ALTER TABLE` (for example `meetings.source*`, `issues.commit_sha/pr_number`, `users.status`, `projects.lifecycle_status DEFAULT 'active'`).
- Multi-step identity migrations in `schema.ts` run inside `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`. Preserve existing rows; never drop or rewrite user data without an explicit migration and backup.

## Reads and Writes

- Workspace reads go through `getWorkspaceSnapshot()`. Workspace writes go through `commitWorkspaceCollections()` in `src/server/db.ts` inside a transaction; the commit route validates allowlisted keys and payload shapes before calling it.
- Domain writers live in `src/server/database/write*.ts` or `src/server/repositories/*`; map rows explicitly to domain types instead of leaking raw rows to routes.
- Use prepared statements with `?` parameters; do not interpolate values into SQL strings.
- Issue sync audit rows use `recordIssueSyncEvent` (`issue_sync_events`); AI usage rows use `recordAiUsagePersistent` (`ai_usage`).

## Backup

- `npm run db:backup` uses SQLite's online backup API, writes a consistent `fde.db` snapshot under `data/backups/<timestamp>/`, and checks `PRAGMA integrity_check`. `--retain N` keeps the newest N snapshots.
- `tests/db-backup.test.ts` exercises the script against a temporary database.
