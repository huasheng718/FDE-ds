# Implement

- [x] 1. Add `maskChinaMobile` and unit tests.
- [x] 2. Mask public directory API and update AuthScreen directory/pending display.
- [x] 3. Mask AccountApprovalPanel list, notices, edit placeholder.
- [x] 4. Mask PersonalSettingsModal current phone, new-phone input behavior, JSON export.
- [x] 5. Mask App registration toast phone.
- [x] 6. Add directory masking regression test.
- [x] 7. Run `npm run lint`, `npm test`, `npm run build`; browser smoke login directory/account panel/personal settings.

## Validation

- `npm run lint`
- `npm test` (32 files / 93 tests)
- `npm run build`
- Browser smoke: login page directory masked; account approval panel masked; edit phone placeholder masked and value empty; personal settings shows masked current phone and empty new-phone input.
