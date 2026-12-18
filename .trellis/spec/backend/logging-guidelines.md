# Logging Guidelines

## Current State

- There is no structured logging framework or logger module. Server route handlers do not write console logs.
- Durable records live in SQLite:
  - `ai_usage` — written by `recordAiUsagePersistent` (`src/server/ai/usageStore.ts`) with endpoint, durationMs, status and createdAt; `usage.ts` also keeps an in-memory list.
  - `issue_sync_events` — written by `recordIssueSyncEvent` (`src/server/audit.ts`) for issue/GitHub sync actions.
  - `captcha_challenges` — short-lived captcha hashes, deleted on use/expiry (not a log).
- Client logging: `App.tsx` calls `console.error('工作区保存失败', error)` when persistence fails. Do not add `console.log` in browser components.
- Scripts (`scripts/*.mjs`) print concise stdout/stderr messages. `scripts/quality-report.mjs` prints JSON to stdout for the CI artifact; `scripts/healthcheck.mjs` prints the health JSON on success and one-line failure reason on stderr.

## Rules for New Logging

- Never log passwords, session tokens, captcha codes, full phone numbers or provider secrets. Use masked phone values where output is user-facing.
- Prefer HTTP responses plus the existing audit/usage tables for durable observability. Do not add a logging dependency for a single call site.
- Script/CLI diagnostics stay to one line; write failures to stderr and exit non-zero.
