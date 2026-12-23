# Design

- `src/utils/phone.ts`: add `maskChinaMobile`, preserving first 3 and last 4 digits for 11-digit China mobile numbers.
- `src/server/userSettings.ts`: mask phones in `listDirectoryAccounts` (public login directory).
- `src/components/AuthScreen.tsx`: directory becomes non-interactive masked cards; remove click-to-fill; initial phone input empty; pending approval text masks phone while retaining full number internally for "返回登录".
- `src/components/AccountApprovalPanel.tsx`: mask list/notices/placeholders; phone edit starts empty and uses masked current phone placeholder; keep full data in component state for update comparison.
- `src/components/PersonalSettingsModal.tsx`: display masked current phone, input new phone empty; omit phone from profile patch when blank; export JSON masks phone.
- `src/App.tsx`: mask phone in member registration toast.
- Tests: extend phone utility tests and add public directory masking regression test.
