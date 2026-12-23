# Design — 移除演示与模拟功能

- App boundary: remove demo state/callbacks/props from App and stage/components; derive throughput series in App from real daily reports (last 10 local days report counts).
- Stage boundary: remove `onTriggerPulse`, `onDispatchCrystalDemo`, `cheerCounts`, `onCheerMember`, `onRunAiAgentCycle`; remove cheer animation CSS.
- AI boundary: remove `handleRunAiAgentCycle`/`handleGenerateAiAgentReports` and UI triggers; keep AI Agent data model/display for existing data only.
- Help boundary: keep MCP tool contract/prompt/params, remove interactive sandbox handler/state/button/output/result.
- Seed boundary: delete `src/data/seed/*`, `src/data/initialFdeState.ts`, `src/server/database/seed.ts`, `scripts/check-seed-exports.ts`; `getDb()` only initializes schema/migrations. Tests that needed seed use small inline fixtures or bootstrap fresh admin.
- Date helper: add `src/utils/date.ts` (`formatLocalDate`, `formatLocalMonthDay`) for dynamic today/MM-DD defaults.
- Reset boundary: delete reset route and client method; remove Help FAQ reset reference and docs/api entry.

## Rollback

Changes are frontend/CSS/test/data-file cleanups plus `getDb()` seeding removal; revert commit restores behavior.
