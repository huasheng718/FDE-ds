# Quality Guidelines

> Code quality standards for backend development.

---

## Overview

<!--
Document your project's quality standards here.

Questions to answer:
- What patterns are forbidden?
- What linting rules do you enforce?
- What are your testing requirements?
- What code review standards apply?
-->

(To be filled by the team)

---

## Forbidden Patterns

<!-- Patterns that should never be used and why -->

(To be filled by the team)

---

## Required Patterns

<!-- Patterns that must always be used -->

(To be filled by the team)

---

## Testing Requirements

<!-- What level of testing is expected -->

(To be filled by the team)

---

## Code Review Checklist

<!-- What reviewers should check -->

(To be filled by the team)

## Deployment Hardening (Project Actual)

- Docker builds must exclude local data, env files, caches and `.next` via `.dockerignore`; Dockerfile includes a healthcheck and runs as the non-root `node` user.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and `poweredByHeader: false` are configured in `next.config.ts`.
- Login failures are rate limited in `src/server/loginRateLimit.ts` (same IP + phone: 5 failures / 15 min; same IP: 20 failures / 15 min). Success clears the pair bucket; 429 responses include `Retry-After`. Multi-instance production must add gateway-level limiting too.
- `FDE_ADMIN_PASSCODE` is an alternate admin/lead login password, not a bootstrap lock; fresh databases must always remain bootstrap-able.
- Database backup uses `node:sqlite` `backup()` + `PRAGMA integrity_check` in `scripts/db-backup.mjs`; `--retain N` prunes older snapshots. Document backup cadence, retention and restore drills in deployment docs.
- Health endpoint `aiConfigured` reflects whether the configured `opencode` binary is discoverable on PATH or as an executable path.
