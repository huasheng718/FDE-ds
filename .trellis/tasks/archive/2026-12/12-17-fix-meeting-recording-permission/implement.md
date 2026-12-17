# Implement

- [x] 1. Add `src/utils/recording.ts` with categorized microphone error messages.
- [x] 2. Update `MeetingsView.startRecording` for secure-context check, stream cleanup, Chinese error alert.
- [x] 3. Add `tests/recording-errors.test.ts`.
- [x] 4. Run lint/test/build and browser smoke (denied vs granted fake microphone).

## Validation

- `npm run lint`
- `npm test` (33 files / 96 tests)
- `npm run build`
- Playwright: permission denied shows Chinese guidance; granted fake mic records and stops; no raw `Permission denied`.
