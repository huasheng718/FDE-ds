import { describe, expect, it } from 'vitest';
import { buildDefaultRecord, clampScore } from '../src/utils/performanceDefaults';
import type { FdeMember } from '../src/types/fde';
const member = { id: 'm1', name: 'Member', teamGroup: 'AI 项目组' } as FdeMember;
describe('default performance scores', () => {
  it('preserves an observed zero goal attainment score', () => {
    const record = buildDefaultRecord('2026-12', member, 0, 0);
    expect(record.self.scores.goalAttainment).toBe(0);
    expect(record.manager.scores.goalAttainment).toBe(0);
  });
  it('clamps invalid numeric input and does not share review score objects', () => {
    expect(clampScore(NaN, 40)).toBe(0);
    expect(clampScore(-10, 40)).toBe(0);
    expect(clampScore(100, 40)).toBe(40);
    const record = buildDefaultRecord('2026-12', member, 50, 3);
    expect(record.self.scores.goalAttainment).toBe(20);
    record.self.scores.values = 0;
    expect(record.manager.scores.values).toBe(22);
  });
});
