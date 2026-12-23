# Directory Structure

## App Shell

- `src/app/layout.tsx` — root layout, metadata, global CSS imports and fonts.
- `src/app/page.tsx` — renders the client app `src/App.tsx`.
- `src/App.tsx` — `'use client'` orchestrator: auth state, per-collection state, save state, view routing and lazy-loaded workbench views. Avoid making it grow without a concrete reason.

## Client Logic

- `src/app/hooks/` — `useWorkspacePersistence.ts` and `saveQueue.ts` (debounced/retried workspace delta saving).
- `src/app/handlers/` — handler factories for collection CRUD: `goals.ts`, `issues.ts`, `members.ts`, `requirements.ts`, `tasks.ts`. They receive setters/refs/notify callbacks instead of importing app state.
- `src/hooks/use-count-up.ts` — number count-up animation hook.

## Components

- `src/components/*.tsx` — top-level workbench views and modals (e.g. `GoalsManagementView.tsx`, `MembersWorkbenchView.tsx`, `MeetingsView.tsx`, `RequirementsWorkbenchView.tsx`).
- `src/components/stage/` — 3D/isometric scene primitives and HUDs; `src/components/IsometricCockpitStage.tsx` is the cockpit scene.
- `src/components/views/` — secondary views (e.g. `WorkloadMatrixView.tsx`).
- `src/components/application/` — BoardUI-derived app shell pieces (`auth/`, `dashboard/`, `settings/`, `theme/`), source-owned; not mounted by the active `App.tsx` entry (verified 2026-12-18).
- `src/components/base/` — BoardUI source-owned primitives (buttons, inputs, badges, modals, etc.). Prefer using/extending these before creating lookalikes.
- `src/components/foundations/` — direction, icons, scroll-fade and template-copy primitives.
- `src/components/meetingsMarkdown.ts`, `taskKanbanModel.ts` — pure UI/domain helpers.

## Shared Code

- `src/types/` — shared domain/API types (`fde.ts`, `accounts.ts`, `meetings.ts`, `performance.ts`, `context.ts`).
- `src/config/` — enums and `DEFAULT_USER_SETTINGS` (`workspaceConfig.ts`).
- `src/utils/` — API client (`apiClient.ts`), `cx()`, date/phone/formatting/domain helpers.
- `src/styles/` — `globals.css`, `theme.css` (semantic tokens + dark overrides) and `typography.css`; `src/index.css` holds app-specific CSS.

## Rules

- Use the `@/` alias (`@/components/...`, `@/utils/...`, `@/types/...`).
- Never import `src/server/**` runtime code into client components; type-only imports are fine.
- New UI uses BoardUI semantic tokens and `cx()`; color exceptions are listed in `component-guidelines.md`.
