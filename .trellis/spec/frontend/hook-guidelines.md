# Hook Guidelines

## Existing Hooks

- `src/app/hooks/useWorkspacePersistence.ts`:
  - `computeWorkspaceDelta(snapshot, lastSynced, role)` compares collections and restricts `bp_viewer` to `notifications`.
  - `useWorkspacePersistence(options)` keeps the latest options in a ref, creates a `createSaveQueue` in an effect and enqueues deltas when the snapshot changes.
  - The effect re-subscribes when `enabled`, `role`, `lastSyncedRef`, `debounceMs` or `maxRetries` change, and disposes the queue on cleanup.
- `src/app/hooks/saveQueue.ts` — `createSaveQueue`: one in-flight save, debounced flush (default 120ms), merges pending deltas, retries with backoff (`maxRetries` default 2), exposes `enqueue` and `dispose`.
- `src/hooks/use-count-up.ts` — `requestAnimationFrame` interpolation with cleanup; pure display helper.

## Patterns

- Keep rendering pure; side effects (timers, listeners, fetch queues) belong in `useEffect` with cleanup.
- Use `useRef` for latest callbacks/options when effects should not restart on every render (see `latest.current = options` in `useWorkspacePersistence`).
- Use `useCallback`/`useMemo` in `App.tsx` for handlers and derived data passed into memoized views.
- Auth/workspace API calls go through `apiClient` (`apiFetch`) in `src/utils/apiClient.ts`: it sets `X-Requested-With: XMLHttpRequest`, sends the in-memory Bearer token when present, uses same-origin credentials and throws `Error(data.error)` on non-2xx. The issue sync handler currently calls `fetch('/api/repositories/sync')` directly for its dedicated flow.
- Shared hooks live in `src/app/hooks/` (workspace/app state) or `src/hooks/` (reusable UI hooks). Name hooks `useXxx`.
- Test hook logic via exported pure functions (e.g. `computeWorkspaceDelta`) or handler factories; the project has no jsdom/testing-library hook harness.
