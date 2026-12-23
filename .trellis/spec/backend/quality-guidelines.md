# Quality Guidelines

## Required Checks

Run with Node 24 from `03_工程项目/FDE-ds`:

- `npm run check:runtime`
- `npm run lint` (`next typegen && tsc --noEmit`)
- `npm test` (Vitest)
- `npm run build`
- `npm run test:e2e` after build (Playwright request tests; no browser binary needed)
- `npm run quality:check` (line-count ratchet)

## Testing Requirements

- Add or update a focused test when changing auth, workspace persistence, database writes, AI routes, captcha/rate limiting or scripts.
- Database tests must use a temporary `SQLITE_DB_PATH` and reset the DB singleton; never touch `data/fde.db`.
- Tests must exercise production code or real script execution. Do not keep assertions that only compare locally constructed objects/constants (see `tests/healthcheck-script.test.ts` and `tests/ai-usage-query.test.ts`).
- Script tests that need an HTTP server in the same process must run the script asynchronously (`execFile`/`spawn`) so the server event loop is not blocked.
- `npm test` is the primary Vitest entry; `tests/quality-inventory.test.ts` is included there (the old `node:test` file was migrated).

## Quality Ratchet

- `scripts/quality-baseline.json` records the current 500+ line files and their line counts. `npm run quality:check` fails when a new file exceeds 500 lines or an existing baseline file grows; shrinking is allowed.
- Do not raise a baseline to make CI pass without review. Do not mass-split files just to satisfy the metric; split only along cohesive boundaries with tests.
- CI runs the quality gate before lint, unit tests, build and E2E.

## Deployment and Security Baseline

- No secrets, real phone numbers, credentials or `.env.local` in the repo; `.dockerignore` excludes data, env files, dependencies, `.next` and local caches.
- Keep the security headers and `poweredByHeader: false` configured in `next.config.ts`.
- Login failures are rate limited in `src/server/loginRateLimit.ts` (same IP + phone: 5 failures / 15 min; same IP: 20 failures / 15 min). Success clears the pair bucket; 429 responses include `Retry-After`. Multi-instance production must also limit at the gateway.
- `FDE_ADMIN_PASSCODE` is an alternate admin/lead login password, not a bootstrap lock; fresh databases must stay bootstrap-able.
- Database backup uses `node:sqlite` `backup()` + `PRAGMA integrity_check` in `scripts/db-backup.mjs`; `--retain N` prunes older snapshots.
- Health endpoint `aiConfigured` reflects whether the configured `opencode` binary is discoverable. Dockerfile `HEALTHCHECK` calls `scripts/healthcheck.mjs`, which validates JSON `ok === true` and `engine === 'sqlite'`.
