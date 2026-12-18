# State Management

## Workspace State

- `src/App.tsx` owns the authenticated app state with React `useState`: `currentUser`, `userSettings`, `notifications`, `meetings`, and one state array per `WorkspaceCollections` key (`projects`, `members`, `aiAgents`, `tasks`, `dailyReports`, `vacantBpSlots`, `knowledgeLayers`, `dispatchLogs`, `workGoals`, `okrNodes`, `probationPlans`, `requirements`, `issues`, `performanceRecords`, `memberDossiers`).
- SQLite (via `/api/workspace` and `/api/auth/session`) is the source of truth. After login, `App` loads the workspace snapshot and feeds it to `useWorkspacePersistence`, which debounces changed collections and calls `apiClient.commitWorkspace(delta)` (`POST /api/workspace/commit`).
- Save status (`idle/pending/saving/saved/error`) and retry feedback are local UI state in `App`; failed saves show a toast and retry through the queue. Do not bypass the queue with ad-hoc persist calls for collection data.
- `bp_viewer` may only modify `notifications`: enforced in `computeWorkspaceDelta` and in the commit route (403 otherwise). Keep both checks in sync.

## Auth & Settings

- `src/utils/apiClient.ts` keeps the bearer token in module memory (`setAuthToken`/`getAuthToken`). The session also uses the `fde_session` cookie, set `HttpOnly` by `authCore.buildSessionCookieAttributes` (plus `SameSite`/`Secure` rules). Do not persist the token in localStorage.
- Theme helpers (`src/components/application/theme/theme-toggle.tsx`) persist `light`/`dark` under `localStorage['boardui:theme']` and toggle `document.documentElement.classList` (`dark`). The BoardUI dashboard/settings tree under `src/components/application/**` is not mounted by the active `App.tsx` entry; for browser checks, apply `.dark` to `<html>` directly.
- User settings come from `settings` on session/workspace responses; `DEFAULT_USER_SETTINGS` in `src/config/workspaceConfig.ts` is the client fallback. Server-side settings are stored per user.

## UI State

- View navigation is local state (`activeView`, `WorkbenchView`), not URL routing; most workbench views are lazy-loaded via `React.lazy`.
- Modal/open states (command palette, settings, notifications, dispatch, report) live in `App`; pass state/handlers down. Small contexts are limited to UI primitives (`template-copy`, `settings-modal-context`, dropdowns, sidebar tabs).
- Local state is preferred; there is no Redux/Zustand/React Query. Reuse handler factories in `src/app/handlers/` for collection mutations.
