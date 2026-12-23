# Component Guidelines

> How components are built in this project.

---

## Workbench Page Structure

All non-cockpit workbench views (`RequirementsWorkbenchView`, `TasksWorkbenchView`, `KnowledgeBaseView`, `MembersWorkbenchView`, `MeetingsView`, etc.) share one visual skeleton:

1. Root `<div className="space-y-4" data-testid="<view>-view">`.
2. **Summary strip**: `grid grid-cols-2 lg:grid-cols-4` on a `bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default` surface. Each cell is `p-4` with a `text-xs text-text-tertiary` label, a `text-2xl font-bold font-mono-tabular` value, and a small right-aligned note.
3. **Filter/action toolbar**: `bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3`. Type/status filters use a segmented `p-1 bg-background-tertiary-default rounded-lg` container with `role="tablist"`; search uses BoardUI `InputBase` (`size="small"`, `leadingIcon={Search}`, `fieldClassName="w-52"`–`w-64`); primary action is `bg-accent-600 hover:bg-accent-700 text-text-white`.
4. **Ledger card**: `bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden`, header `px-5 py-3.5 border-b border-border-button-default`, rows separated by `divide-y divide-separator-border`.

Keep `MeetingsView` aligned with this skeleton when changing it again. Its Markdown editor is wrapped in `.meeting-md-editor` (`src/index.css`) so third-party chrome uses semantic tokens instead of its own light/dark theme.

## Styling Patterns

- Colors come from BoardUI semantic tokens only (no raw palette classes; `bg-black/xx` is only for modal backdrops, matching the BoardUI modal).
- Use `cx()` from `@/utils/cx` when conditionally merging classes.
- Modals: fixed overlay `fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4` (or `/45`) → card `bg-background-primary-default border border-border-button-default rounded-xl shadow-xl`; header `px-5 py-4 border-b border-border-button-default`, scrollable body, footer `px-5 py-4 border-t border-border-button-default flex justify-end gap-2`.
- Form fields in workbench modals: label `block text-xs font-medium text-text-secondary mb-1`; input/select `w-full px-3 py-2 text-xs bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600`.
- Buttons: primary `px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg`; secondary `px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg`.
- Icons in JSX use `lucide-react`; BoardUI components accept icon component references (e.g. `leadingIcon={Search}`), not rendered elements.

## Color Token Exceptions

- Default rule: UI chrome uses BoardUI semantic tokens and `cx()`. Do not add raw palette classes or hex/oklch literals to workbench views, modals, settings or shared UI.
- Documented exceptions (verified 2026-12-18) where literal colors are part of the artifact/data, not theme chrome:
  - 3D/isometric scene and HUD rendering: `src/components/IsometricCockpitStage.tsx`, `src/components/stage/**`.
  - Illustration SVG/canvas artwork: `src/components/MoleCharacterSvg.tsx`, `src/components/AgentBeeSvg.tsx`, `src/components/GroundTracksSvg.tsx`, `src/components/application/settings/plan-art-flame.tsx`.
  - Brand marks and payment logos in `src/components/application/settings/settings-billing-parts.tsx` keep their brand colors.
  - Persisted avatar color presets/default in `src/components/PersonalSettingsModal.tsx` and `src/App.tsx` (`avatarColor` values).
  - BoardUI built-in source components under `src/components/base/**` (upstream source; edit only when updating that component).
- Do not copy literal colors from these files into business UI. If a new exception is unavoidable, document the reason here before adding it.
- Chart primitives use `var(--color-chart-*)`, `var(--color-accent-*)`, `var(--color-text-*)` and `var(--color-border-*)` tokens so they follow light/dark themes (migrated and verified 2026-12-18).

## Forms, Accounts & Member Onboarding

- New member onboarding is a **single flow**: `MembersWorkbenchView` → “登记新成员” modal (`data-testid="register-member-modal"`) collects member profile fields plus login phone/email and calls `onRegisterMember(payload)`.
- `App.handleRegisterMember` is async: for active members it first calls `apiClient.preRegisterAccount({ ..., memberId, rejectExistingInvite: true })`, then appends member/dossier/probation state. On failure the error propagates to the modal and no member state is changed.
- Do **not** add a separate “预登记手机号” form to `AccountApprovalPanel`; that panel is only for approvals, status changes, phone backfill and listing accounts/invites. Pass a `refreshKey` prop when the parent needs to refresh its account list.
- Onboarding entry is restricted to `admin`/`lead`, matching `/api/auth/accounts` authorization.
- Resigned member profiles skip login-account creation; active members require a valid `normalizeChinaMobile` phone.
- `preRegisterPhone` defaults to upsert for legacy API callers; `rejectExistingInvite: true` makes duplicate unclaimed invites throw `PHONE_EXISTS`/`EMAIL_EXISTS` (used by member onboarding).

## Task Editor Modal

- New/edit task modal (`TasksWorkbenchView.tsx`) follows the shared requirement/meeting modal shell: `max-w-5xl`, `max-h-[92vh]`, header `px-5 py-4`, footer `px-5 py-3.5`, body `grid lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]`, auxiliary card `rounded-xl border border-border-button-default bg-background-secondary-default p-4`.
- Keep task title, description, assignee, project and due date visible. Task type, status and priority are visible button groups (`aria-pressed`), not `<select>` dropdowns.
- Put estimated hours, progress, linked goal and source requirement under the `更多设置` disclosure. New tasks start collapsed; editing starts expanded so existing values are not hidden. Blocker note appears inline only while status is `blocked`.
- Preserve payload/default semantics and test hooks (`task-editor-modal`, `submit-task-editor-btn`) when adjusting this layout.

## Project Matrix & Lifecycle

- Project create/edit uses `ProjectEditorModal.tsx` with the same shared modal shell. Team group, stage and health are visible button groups; monthly goal fields, knowledge count and SLA days live under `更多设置`.
- Lifecycle is `lifecycleStatus?: 'active' | 'disabled' | 'archived'` (missing means `active`) persisted in `projects.lifecycle_status`. Only `active` projects can be edited, disabled or archived; archiving requires `progress >= 100`; `disabled` may be re-enabled; `archived` is terminal.
- An empty project has no references in tasks, requirements, work goals, daily reports, meetings or member dossier practical/achievement/crystal records. Empty projects can be deleted; non-empty projects cannot be deleted and can only be disabled. Rules live in `src/app/handlers/projects.ts`; keep UI actions aligned with those predicates.

## OKR Canvas

- `OkrCanvasView` sizes its non-fullscreen root from `availableHeight`. Do not add `flex-1` to that root: in an auto-height parent its flex-basis becomes 0, collapsing the canvas viewport to ~2px and hiding all goal cards (the target page bug fixed 2026-12-22).

## Accessibility & Test Hooks

- Preserve/use `role="tablist"`/`role="tab"`/`aria-selected` for segmented filters, `role="dialog"`/`aria-modal`/`aria-labelledby` for modals, and `aria-label` for icon-only buttons and search fields.
- Stable test IDs used by smoke checks: `meetings-view`, `open-add-meeting-btn`, `meeting-search-input`, `meeting-row-<id>`, `meeting-modal`, `save-meeting-btn`, `open-register-member-btn`, `register-member-modal`, `register-member-phone`, `register-member-email`, `register-member-error`, `submit-register-member-btn`, `account-preregister-form` (removed).

## Demo-Free Product Surface (Plan B)

- Demo controls were removed from the product UI and code: no “重置数据”, “实时模拟”, “运送晶石”, “推进一次”, “加油”, “模拟调用”, “AI 生成今日日报”, or Agent “巡检” actions.
- `UserSettings` no longer contains `autoLiveStreaming`; stale saved settings keys are dropped on read/save.
- Real workbench data comes only from user/API actions. A fresh SQLite database starts without seeded demo data or users; first-use goes through the admin bootstrap screen.
- Do not add sample preset buttons or prefilled demo report text; form defaults use `src/utils/date.ts` (`formatLocalDate`, `formatLocalMonthDay`) instead of fixed dates.
- Do not auto-seed demo collections in `getDb()`; tests that need records must create small inline fixtures or bootstrap an admin explicitly.
- The “交付吞吐” chart now derives a 10-day daily-report count series from real `dailyReports` state.

## Phone Number Masking

- Render phone numbers in UI with `maskChinaMobile` (`13800138000` → `138****8000`): login team directory, account approval list/notices, toasts, pending-approval messages, and personal settings current-phone display.
- The unauthenticated session directory endpoint (`listDirectoryAccounts` / `/api/auth/session`) must return masked phones; never expose full numbers to login-page visitors.
- Phone entry forms (admin phone edit, profile new phone) start empty and show the masked current number in a placeholder/hint; keep full values only in component/API state required for authorized updates.
- Do not use click-to-fill phone conveniences in public directory lists, and mask phones in exported config JSON.

## Microphone Permission UX

- Permission failures from `getUserMedia` must be translated with `describeMicrophoneError` (`src/utils/recording.ts`) rather than rendering raw `DOMException.message` (e.g. "Permission denied").
- Meeting recording checks `window.isSecureContext`; guides users to allow microphone in browser site permissions and OS settings; cleans up any acquired stream on failure; keeps text file import as fallback.

## Motion / Micro-interactions

- Use `motion/react` (already a dependency) with the BoardUI motion recipes: 150–300ms UI transitions, opaque fade/scale/small-blur entrances, faster exits, tight springs only for layout reflow, and no press-scale (color tokens for press).
- Wrap the authenticated app in `MotionConfig reducedMotion="user"`.
- Never apply transform/filter to workbench view wrappers when views can contain `fixed` modals (it creates a containing block and breaks viewport positioning); use opacity-only for view transitions.
- Existing motion recipes: sidebar active pill (`layoutId="sidebar-active-pill"`), KPI stagger/lift variants, Meetings modal/list `AnimatePresence`, command palette, and Toast.

## Requirement Intake & AI Title

- Requirement registration is description-first: the raw requirement quote / business context is the main Markdown editor (`fde-md-editor`), with other fields in an auxiliary sidebar. There is no manual title input.
- On submit, `RequirementsWorkbenchView` calls `apiClient.summarizeRequirementTitle` (`/api/ai/requirement-title`); when AI is unavailable/returns empty it falls back to `deriveRequirementFallbackTitle` (complete first sentence with Markdown markers stripped).
- Keep title utilities in `src/utils/requirementTitle.ts` and cover sanitize/fallback/route failures in tests.
