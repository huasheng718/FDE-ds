# Quality Guidelines

> Code quality standards for frontend development.

---

## Required Checks

Run from the project root (`03_工程项目/FDE-ds`) with Node 24 (`source "$NVM_DIR/nvm.sh" && nvm use 24`):

- `npm run lint` (`next typegen && tsc --noEmit`)
- `npm test` (Vitest, 38 files / 127 tests at the time of writing, 2026-12-22)
- `npm run build`
- `npm run quality:check` (line-count ratchet against `scripts/quality-baseline.json`)

## Browser Verification Pattern

- Do not use the developer's live `data/fde.db` for destructive or stateful UI checks. Snapshot it (`VACUUM INTO '/tmp/...'` via Node 24 `node:sqlite`) and start a temporary server with `SQLITE_DB_PATH=/tmp/<snapshot>.db npx next start -p <port> -H 127.0.0.1`; kill the background job afterwards.
- Login smoke uses the local admin account (`13800000000`) in the snapshot; test data created through the UI is isolated to the temp DB.
- For permission checks, non-admin test accounts may be given a temporary password hash in the temp DB only; never mutate `data/fde.db` users.
- For UI color changes, verify affected pages in both light and dark mode in a browser; do not rely on class-name scans alone.

## Testing Notes

- `tests/scene-lighting.test.ts` explicitly asserts the original `KANBAN_COLUMNS` done-column class string (`taskKanbanModel.ts`) — do not tokenize/migrate that model without updating the compatibility intent.
- Meeting persistence/source tests live in `tests/meetings.test.ts` and `tests/meeting-source.test.ts`; they verify pure data helpers, not UI class names.
- Account invite registration and auto-activation are covered in `tests/auth-account-flow.test.ts` and `tests/auth-phone-routes.test.ts`; onboarding changes must keep them green.
- When `preRegisterPhone` strict duplicate behavior changes, add a focused regression test (see `rejectExistingInvite` case).
- Do not add tautological tests that only assert on locally constructed objects/constants; test production functions or execute the real script.
