# Backend Development Guidelines

> Project-specific conventions, verified against the codebase on 2026-12-18.

## Guidelines Index

| Guide | Description |
|-------|-------------|
| [Directory Structure](./directory-structure.md) | Route handlers, server modules and scripts |
| [Database Guidelines](./database-guidelines.md) | node:sqlite connection, schema, migrations, transactions and tests |
| [Error Handling](./error-handling.md) | HTTP status mapping, auth/CSRF order, validation and AI errors |
| [Quality Guidelines](./quality-guidelines.md) | Required checks, testing rules, quality ratchet and deployment baseline |
| [Logging Guidelines](./logging-guidelines.md) | Current observability tables, client/script logs and redaction rules |

## Pre-Development Checklist

- Read `docs/constitution.md`. Complex work needs a trellis plan and execution plan before code changes.
- For routes: authenticate + CSRF check first, validate request bodies, and return `NextResponse.json` errors with the established status mapping.
- For database work: add schema/migrations in `src/server/database/schema.ts` and `getDb()`; tests use a temporary `SQLITE_DB_PATH` and reset the DB singleton.
- Read the database, error-handling and logging guides relevant to the change.

## Quality Check

- `npm run check:runtime`
- `npm run lint`
- `npm test`
- `npm run build`
- `npm run quality:check`
- `npm run test:e2e` after build
