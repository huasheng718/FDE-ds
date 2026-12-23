# Directory Structure

> Backend layout, verified against the codebase on 2026-12-18.

## Route Handlers

- `src/app/api/**/route.ts` are Next.js App Router handlers exporting HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) and returning `NextResponse`.
- Routes that read the database or session set `export const dynamic = 'force-dynamic'`.
- Authenticated writes call `getAuthFromRequest(req, { requireCsrfCheck: true })` before reading the body.
- Keep route handlers thin; put reusable domain logic in `src/server/`.

## Server Modules

| Path | Responsibility |
|---|---|
| `src/server/db.ts` | `getDb()`, `getWorkspaceSnapshot()`, `commitWorkspaceCollections()`; connection cache, schema init and column migrations |
| `src/server/database/schema.ts` | `CREATE TABLE IF NOT EXISTS` definitions and identity-table migrations |
| `src/server/database/writeOperations.ts`, `writePlanning.ts`, `writeMeetings.ts` | Workspace collection writers called by `commitWorkspaceCollections` |
| `src/server/database/workspaceTypes.ts` | `WorkspaceCollections` shape and collection keys |
| `src/server/repositories/issuesRepository.ts` | Issue row mapping and read/write |
| `src/server/auth.ts`, `authCore.ts` | Sessions, bootstrap, registration/account review, profile, CSRF check, cookie helpers |
| `src/server/captcha.ts`, `loginRateLimit.ts`, `userSettings.ts` | Captcha challenges, in-memory login limiting, per-user settings |
| `src/server/audit.ts` | `issue_sync_events` writes |
| `src/server/errors.ts` | `AppError` hierarchy (`UnauthorizedError`, `ForbiddenError`, `ConflictError`) |
| `src/server/ai/` | `geminiClient.ts` facade (`generateText`, rate limit), `opencodeClient.ts` CLI runner, usage records, `schemas.ts` |
| `src/server/integrations/github/` | GitHub API client and repository URL parsing |

## Other Directories

- `src/types/` — shared domain types; `WorkspaceCollections` is exported from `src/server/db` for type-only client imports.
- `scripts/` — Node entry points used by npm scripts (`check-runtime.mjs`, `healthcheck.mjs`, `db-backup.mjs`, `quality-*.mjs`).
- `tests/` — Vitest server/contract tests; `tests/e2e/` holds Playwright request tests.
- `data/` — runtime SQLite directory (gitignored); never import or ship it.
- `docs/` — deployment, architecture, API and database docs; update the relevant doc when behavior changes.
