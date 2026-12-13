import type { FdeMember, MonthlyPerformanceRecord, PerformanceDimensionScores } from '../types/fde';

export function clampScore(val: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.round(val)));
}

export function buildDefaultRecord(
  month: string,
  member: FdeMember,
  goalAvgPct: number,
  crystalCount: number,
): MonthlyPerformanceRecord {
  const goalPts = clampScore(Math.round((goalAvgPct / 100) * 40), 40);
  const contribPts = clampScore(Math.min(25, 16 + crystalCount * 2), 25);
  const baseScores: PerformanceDimensionScores = {
    values: 22,
    goalAttainment: goalPts,
    contribution: contribPts,
    bonus: 5,
  };
  return {
    id: `perf-${month}-${member.id}`,
    month,
    memberId: member.id,
    status: 'draft',
    self: {
      submitted: false,
      evaluatorName: member.name,
      scores: { ...baseScores },
      comment: '',
    },
    manager: {
      submitted: false,
      evaluatorName: '楚客（主管）',
      scores: { ...baseScores },
      comment: '',
    },
    business: {
      submitted: false,
      evaluatorName: `${member.teamGroup}业务方`,
      scores: { ...baseScores },
      comment: '',
    },
  };
}

