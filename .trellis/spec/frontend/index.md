# Frontend Development Guidelines

> Project-specific conventions, verified against the codebase on 2026-12-18.

## Guidelines Index

| Guide | Description |
|-------|-------------|
| [Directory Structure](./directory-structure.md) | App shell, components, hooks, handlers and shared code |
| [Component Guidelines](./component-guidelines.md) | Workbench skeleton, BoardUI components, semantic tokens and exceptions |
| [Hook Guidelines](./hook-guidelines.md) | Workspace persistence queue, hooks and data fetching |
| [State Management](./state-management.md) | Client state, server snapshots, auth token and theme |
| [Quality Guidelines](./quality-guidelines.md) | Required checks, browser verification and testing notes |
| [Type Safety](./type-safety.md) | TypeScript setup, boundary validation and client/server type imports |

## Pre-Development Checklist

- Read `docs/constitution.md`. Complex work needs a trellis plan and execution plan before code changes.
- Read the guide(s) for the area you are changing.
- Check for an existing BoardUI component under `src/components/base/` or `application/` before building new UI.
- Use semantic tokens and `cx()`; the only allowed literal-color exceptions are listed in `component-guidelines.md`.
- Keep `src/App.tsx` and baseline oversized files from growing; run `npm run quality:check`.

## Quality Check

- `npm run lint`
- `npm test`
- `npm run build`
- `npm run quality:check`
- UI changes: verify light and dark rendering in a browser; `npm run test:e2e` after build.
