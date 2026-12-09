import { describe, expect, it } from 'vitest';
import { applyGoalPatch } from '@/src/app/handlers/goals';
import type { WorkGoal } from '@/src/types/fde';

const base = { id: 'g1', title: '测试目标', status: 'in_progress', progressPct: 40, keyResults: [{ id: 'kr1', text: 'KR1', done: false }, { id: 'kr2', text: 'KR2', done: false }] } as unknown as WorkGoal;

describe('applyGoalPatch', () => {
  it('completes all KRs when status becomes completed', () => { const next = applyGoalPatch(base, { status: 'completed' }); expect(next.progressPct).toBe(100); expect(next.keyResults.every((kr) => kr.done)).toBe(true); });
  it('recomputes progress from KRs when reopened', () => { const done = { ...base, status: 'completed', progressPct: 100, keyResults: [{ id: 'kr1', text: 'KR1', done: true }, { id: 'kr2', text: 'KR2', done: false }] } as unknown as WorkGoal; const next = applyGoalPatch(done, { status: 'in_progress' }); expect(next.progressPct).toBe(50); });
  it('clamps explicit progress and syncs status', () => { expect(applyGoalPatch(base, { progressPct: 130 }).progressPct).toBe(100); expect(applyGoalPatch(base, { progressPct: 100 }).status).toBe('completed'); const reopened = applyGoalPatch({ ...base, status: 'completed' } as WorkGoal, { progressPct: 30 }); expect(reopened.status).toBe('in_progress'); });
});
