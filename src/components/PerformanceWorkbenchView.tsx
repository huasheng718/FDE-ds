import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Sparkles,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AuthUser,
  DailyReportEntry,
  FdeGroup,
  FdeMember,
  MemberDossier,
  MonthlyPerformanceRecord,
  OpenGlobalContextMenuFn,
  PerformanceDimensionScores,
  PerformanceEvaluatorRole,
  PerformanceReviewStatus,
  PerspectiveMode,
  SelectedEntity,
  WorkGoal,
} from '../types/fde';

interface PerformanceWorkbenchViewProps {
  records: MonthlyPerformanceRecord[];
  members: FdeMember[];
  goals: WorkGoal[];
  dossiers: MemberDossier[];
  dailyReports: DailyReportEntry[];
  currentUser: AuthUser;
  onUpsertRecord: (record: MonthlyPerformanceRecord) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onNotify: (text: string) => void;
}

const MONTHS_2026 = [
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12',
];

const DIMENSION_META: Array<{
  key: keyof PerformanceDimensionScores;
  label: string;
  max: number;
  hint: string;
}> = [
  { key: 'values', label: '价值观', max: 25, hint: '客户第一 · 担当协同' },
  { key: 'goalAttainment', label: '目标达成', max: 40, hint: '月度/OKR 指标达成' },
  { key: 'contribution', label: '贡献值', max: 25, hint: '知识晶石 · 跨区支援' },
  { key: 'bonus', label: '加分项', max: 10, hint: '专项突破 · 带教复用' },
];

const PARTY_META: Record<
  PerformanceEvaluatorRole,
  { label: string; weightPct: number; weight: number }
> = {
  self: { label: '自评', weightPct: 20, weight: 0.2 },
  manager: { label: '主管评价', weightPct: 40, weight: 0.4 },
  business: { label: '业务方评价', weightPct: 40, weight: 0.4 },
};

const STATUS_META: Record<PerformanceReviewStatus, { label: string; color: string }> = {
  draft: { label: '未开始', color: 'text-text-tertiary' },
  in_review: { label: '评分中', color: 'text-status-yellow-text' },
  calibrated: { label: '待定档', color: 'text-accent-600' },
  finalized: { label: '已归档', color: 'text-state-success-text' },
};

import {
  computeWeightedPerformance,
  sumScores,
} from '../utils/fdeMetrics';
export { computeWeightedPerformance, sumScores };

import { clampScore, buildDefaultRecord } from '../utils/performanceDefaults';

export function PerformanceWorkbenchView({
  records,
  members,
  goals,
  dossiers,
  dailyReports,
  currentUser,
  onUpsertRecord,
  onLocateInCockpit,
  onOpenContextMenu,
  onNotify,
}: PerformanceWorkbenchViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [teamFilter, setTeamFilter] = useState<'ALL' | FdeGroup>('ALL');
  const [trendMode, setTrendMode] = useState<'trend' | 'distribution'>('trend');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(members[0]?.id ?? '');
  const [activeParty, setActiveParty] = useState<PerformanceEvaluatorRole>(() => {
    if (currentUser.role === 'bp_viewer') return 'business';
    if (currentUser.role === 'member') return 'self';
    return 'manager';
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const memberObjectiveMetrics = useMemo(() => {
    const dossierMap = new Map(dossiers.map((d) => [d.memberId, d]));
    const map = new Map<
      string,
      { goalAvgPct: number; goalCount: number; monthCrystals: number; monthReports: number }
    >();

    for (const m of members) {
      const mGoals = goals.filter((g) => g.ownerType === 'member' && g.ownerId === m.id);
      const goalAvgPct =
        mGoals.length > 0
          ? Math.round(mGoals.reduce((s, g) => s + g.progressPct, 0) / mGoals.length)
          : 78;
      const dossier = dossierMap.get(m.id);
      const monthCrystals = (dossier?.crystalRecords ?? [])
        .filter((c) => c.date.startsWith(selectedMonth))
        .reduce((s, c) => s + c.crystals, 0);
      const monthReports = dailyReports.filter(
        (r) =>
          r.authorType !== 'agent' &&
          r.memberId === m.id &&
          r.date.startsWith(selectedMonth),
      ).length;

      map.set(m.id, {
        goalAvgPct,
        goalCount: mGoals.length,
        monthCrystals: monthCrystals || m.knowledgeContributed,
        monthReports,
      });
    }
    return map;
  }, [members, goals, dossiers, dailyReports, selectedMonth]);

  const recordMapForMonth = useMemo(() => {
    const map = new Map<string, MonthlyPerformanceRecord>();
    for (const rec of records) {
      if (rec.month === selectedMonth) {
        map.set(rec.memberId, rec);
      }
    }
    return map;
  }, [records, selectedMonth]);

  const rows = useMemo(() => {
    return members
      .filter((m) => teamFilter === 'ALL' || m.teamGroup === teamFilter)
      .map((member) => {
        const obj = memberObjectiveMetrics.get(member.id) ?? {
          goalAvgPct: 78,
          goalCount: 0,
          monthCrystals: member.knowledgeContributed,
          monthReports: 0,
        };
        const record =
          recordMapForMonth.get(member.id) ??
          buildDefaultRecord(selectedMonth, member, obj.goalAvgPct, obj.monthCrystals);
        const calc = computeWeightedPerformance(record);
        return { member, record, calc, obj };
      });
  }, [members, teamFilter, memberObjectiveMetrics, recordMapForMonth, selectedMonth]);

  const activeRow = useMemo(() => {
    return rows.find((r) => r.member.id === selectedMemberId) ?? rows[0] ?? null;
  }, [rows, selectedMemberId]);

  const teamStats = useMemo(() => {
    if (rows.length === 0) {
      return {
        avgScore: 0,
        selfDone: 0,
        managerDone: 0,
        businessDone: 0,
        finalizedCount: 0,
      };
    }
    const avgScore = Number(
      (
        rows.reduce((s, r) => s + r.calc.weightedTotal, 0) / rows.length
      ).toFixed(1),
    );
    return {
      avgScore,
      selfDone: rows.filter((r) => r.record.self.submitted).length,
      managerDone: rows.filter((r) => r.record.manager.submitted).length,
      businessDone: rows.filter((r) => r.record.business.submitted).length,
      finalizedCount: rows.filter((r) => r.record.status === 'finalized').length,
    };
  }, [rows]);

  // 12-Month Performance Distribution Trend Series (synced with live records & teamFilter)
  const annualTrendData = useMemo(() => {
    const recordLookup = new Map<string, MonthlyPerformanceRecord>();
    for (const r of records) {
      recordLookup.set(`${r.month}::${r.memberId}`, r);
    }

    const memberWaveOffsets: Record<string, number[]> = {
      'fde-chuke': [-3.2, -1.8, -0.5, 1.4, -2.6, 0.8, 2.1, -1.2, 1.8, 0.4, 2.2, 0],
      'fde-cunzhong': [-2.0, -0.9, 1.2, 2.4, 0.5, -1.4, 1.9, 2.6, 0.7, 1.5, 1.0, 0],
      'fde-mingan': [-1.5, 0.2, 1.5, 2.2, 1.1, 2.4, 2.8, 1.9, 3.0, 2.5, 3.1, 0],
      'fde-jiding': [-4.0, -2.5, -1.2, 0.6, 1.8, -0.8, 0.5, 1.4, -1.1, 0.9, 1.2, 0],
      'fde-moke': [-1.8, 0.6, 1.5, -2.1, -3.5, -1.6, 0.4, -2.8, -4.1, -2.2, -1.5, 0],
      'fde-tianheng': [-5.2, -3.4, -1.5, 0.2, 1.4, 2.3, 3.1, 3.8, 4.2, 4.9, 5.4, 0],
      'fde-lifu': [-4.8, -2.9, -1.1, 0.8, 2.0, 2.7, 3.4, 4.0, 4.5, 5.0, 5.2, 0],
    };

    const targetMembers = members.filter(
      (m) => teamFilter === 'ALL' || m.teamGroup === teamFilter,
    );

    return MONTHS_2026.map((monthKey, mIdx) => {
      const memberScores: Array<{ member: FdeMember; score: number }> = targetMembers.map(
        (m) => {
          const explicit = recordLookup.get(`${monthKey}::${m.id}`);
          if (explicit) {
            return { member: m, score: computeWeightedPerformance(explicit).weightedTotal };
          }
          const decRec = recordLookup.get(`2026-12::${m.id}`);
          const decScore = decRec
            ? computeWeightedPerformance(decRec).weightedTotal
            : 82;
          const wave = memberWaveOffsets[m.id]?.[mIdx] ?? ((mIdx % 3) - 1) * 1.6;
          const historical = Number(
            Math.max(64, Math.min(98, decScore - 3.2 + mIdx * 0.28 + wave)).toFixed(1),
          );
          return { member: m, score: historical };
        },
      );

      const vals = memberScores.map((s) => s.score);
      const avgScore =
        vals.length > 0
          ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
          : 0;
      const maxScore = vals.length > 0 ? Math.max(...vals) : 0;
      const minScore = vals.length > 0 ? Math.min(...vals) : 0;

      const bpVals = memberScores
        .filter((s) => s.member.teamGroup === '业务 BP 组')
        .map((s) => s.score);
      const aiVals = memberScores
        .filter((s) => s.member.teamGroup === 'AI 项目组')
        .map((s) => s.score);

      const bpAvg =
        bpVals.length > 0
          ? Number((bpVals.reduce((a, b) => a + b, 0) / bpVals.length).toFixed(1))
          : null;
      const aiAvg =
        aiVals.length > 0
          ? Number((aiVals.reduce((a, b) => a + b, 0) / aiVals.length).toFixed(1))
          : null;

      const highCount = vals.filter((v) => v >= 85).length;
      const midCount = vals.filter((v) => v >= 70 && v < 85).length;
      const lowCount = vals.filter((v) => v < 70).length;

      return {
        monthKey,
        monthLabel: `${mIdx + 1}月`,
        avgScore,
        maxScore,
        minScore,
        bpAvg,
        aiAvg,
        highCount,
        midCount,
        lowCount,
      };
    });
  }, [members, records, teamFilter]);

  const annualTrendSummary = useMemo(() => {
    if (annualTrendData.length === 0) {
      return { annualAvg: 0, peakMonth: '—', peakScore: 0, minScore: 0 };
    }
    const annualAvg = Number(
      (
        annualTrendData.reduce((s, d) => s + d.avgScore, 0) / annualTrendData.length
      ).toFixed(1),
    );
    const peak = annualTrendData.reduce(
      (best, cur) => (cur.avgScore > best.avgScore ? cur : best),
      annualTrendData[0],
    );
    const overallMax = Math.max(...annualTrendData.map((d) => d.maxScore));
    const overallMin = Math.min(...annualTrendData.map((d) => d.minScore));
    return {
      annualAvg,
      peakMonth: peak.monthLabel,
      peakScore: peak.avgScore,
      overallMax,
      overallMin,
    };
  }, [annualTrendData]);

  const handleUpdateScore = (
    record: MonthlyPerformanceRecord,
    party: PerformanceEvaluatorRole,
    dim: keyof PerformanceDimensionScores,
    rawVal: number,
    maxVal: number,
  ) => {
    const nextVal = clampScore(rawVal, maxVal);
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const targetParty = record[party];
    const nextRecord: MonthlyPerformanceRecord = {
      ...record,
      status: record.status === 'draft' ? 'in_review' : record.status,
      [party]: {
        ...targetParty,
        updatedAt: now,
        scores: {
          ...targetParty.scores,
          [dim]: nextVal,
        },
      },
    };
    onUpsertRecord(nextRecord);
  };

  const handleUpdateComment = (
    record: MonthlyPerformanceRecord,
    party: PerformanceEvaluatorRole,
    comment: string,
  ) => {
    const targetParty = record[party];
    onUpsertRecord({
      ...record,
      [party]: {
        ...targetParty,
        comment,
      },
    });
  };

  const handleSubmitParty = (
    record: MonthlyPerformanceRecord,
    party: PerformanceEvaluatorRole,
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const nextParty = {
      ...record[party],
      submitted: true,
      evaluatorName:
        party === 'self'
          ? record.self.evaluatorName
          : currentUser.name || record[party].evaluatorName,
      updatedAt: now,
    };
    const temp: MonthlyPerformanceRecord = {
      ...record,
      [party]: nextParty,
    };
    const allSubmitted =
      temp.self.submitted && temp.manager.submitted && temp.business.submitted;
    const nextStatus: PerformanceReviewStatus =
      temp.status === 'finalized'
        ? 'finalized'
        : allSubmitted
        ? 'calibrated'
        : 'in_review';
    onUpsertRecord({
      ...temp,
      status: nextStatus,
    });
    const memberName = members.find((m) => m.id === record.memberId)?.name ?? '';
    onNotify(
      `已提交「${memberName}」${selectedMonth} ${PARTY_META[party].label}（${PARTY_META[party].weightPct}%）`,
    );
  };

  const handleApplyObjectiveRef = (
    row: (typeof rows)[number],
    party: PerformanceEvaluatorRole,
  ) => {
    const suggestedGoal = clampScore(Math.round((row.obj.goalAvgPct / 100) * 40), 40);
    const suggestedContrib = clampScore(
      Math.min(25, 16 + row.obj.monthCrystals * 2),
      25,
    );
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    onUpsertRecord({
      ...row.record,
      status: row.record.status === 'draft' ? 'in_review' : row.record.status,
      [party]: {
        ...row.record[party],
        updatedAt: now,
        scores: {
          ...row.record[party].scores,
          goalAttainment: suggestedGoal,
          contribution: suggestedContrib,
        },
      },
    });
    onNotify(
      `已引用客观数据为「${row.member.name}」填入参考分（目标 ${suggestedGoal}/40 · 贡献 ${suggestedContrib}/25）`,
    );
  };

  const handleCopyPerformanceSummary = (row: (typeof rows)[number]) => {
    const { member, record, calc } = row;
    const text = [
      `【${selectedMonth} 月度绩效】${member.name}（${member.teamGroup} · ${member.role}）`,
      `综合加权得分：${calc.weightedTotal} 分（等级 ${calc.grade} · ${STATUS_META[record.status].label}）`,
      `四维加权构成：价值观 ${calc.dimWeighted.values}/25 · 目标达成 ${calc.dimWeighted.goalAttainment}/40 · 贡献值 ${calc.dimWeighted.contribution}/25 · 加分项 ${calc.dimWeighted.bonus}/10`,
      `- 自评 (20%)：${calc.selfTotal} 分（${record.self.submitted ? '已提交' : '未提交'}）`,
      `- 主管评价 (40%)：${calc.managerTotal} 分（${record.manager.submitted ? '已提交' : '未提交'}）`,
      `- 业务方评价 (40%)：${calc.businessTotal} 分（${record.business.submitted ? '已提交' : '未提交'}）`,
      record.calibrationNote ? `校准说明：${record.calibrationNote}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedId(member.id);
    window.setTimeout(() => setCopiedId((p) => (p === member.id ? null : p)), 1800);
    onNotify(`已复制「${member.name}」${selectedMonth} 绩效单`);
  };

  const buildRowContextMenu = (
    e: React.MouseEvent,
    row: (typeof rows)[number],
  ) => {
    const { member, record, calc } = row;
    onOpenContextMenu(e, {
      title: `${member.name} · ${calc.weightedTotal} 分 (${calc.grade})`,
      subtitle: `${selectedMonth} · ${member.teamGroup} · ${STATUS_META[record.status].label}`,
      quickGroups: [
        {
          label: '绩效状态',
          columns: 4,
          options: (
            ['draft', 'in_review', 'calibrated', 'finalized'] as PerformanceReviewStatus[]
          ).map((st) => ({
            id: `perf-status-${st}`,
            label: STATUS_META[st].label,
            active: record.status === st,
            tone: st === 'finalized' ? 'blue' : 'default',
            onSelect: () => onUpsertRecord({ ...record, status: st }),
          })),
        },
        {
          label: '切换评分视角',
          columns: 3,
          options: (['self', 'manager', 'business'] as PerformanceEvaluatorRole[]).map(
            (party) => ({
              id: `party-${party}`,
              label: `${PARTY_META[party].label}${PARTY_META[party].weightPct}%`,
              active: activeParty === party,
              onSelect: () => {
                setSelectedMemberId(member.id);
                setActiveParty(party);
              },
            }),
          ),
        },
      ],
      actions: [
        {
          id: 'apply-objective-ref',
          label: '引用当月目标/晶石客观参考分',
          tone: 'primary',
          onSelect: () => {
            setSelectedMemberId(member.id);
            handleApplyObjectiveRef(row, activeParty);
          },
        },
        {
          id: 'copy-perf',
          label: '复制月度绩效明细',
          onSelect: () => handleCopyPerformanceSummary(row),
        },
        {
          id: 'locate-cockpit',
          label: '在 2.5D 驾驶舱定位成员',
          dividerBefore: true,
          onSelect: () =>
            onLocateInCockpit({ type: 'member', id: member.id }, 'isometric'),
        },
      ],
    });
  };

  return (
    <div
      className="space-y-4"
      data-testid="performance-workbench-view"
      data-view="performance"
      data-month={selectedMonth}
    >
      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">{selectedMonth} 团队加权均分</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {teamStats.avgScore}
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              满分 100
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">自评进度 (20%)</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-accent-600">
              {teamStats.selfDone} / {rows.length}
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">已提交</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">主管评价进度 (40%)</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-status-purple-text">
              {teamStats.managerDone} / {rows.length}
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">已复核</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">业务方评价 (40%) · 归档</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-state-success-text">
              {teamStats.businessDone} / {rows.length}
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              已定档 {teamStats.finalizedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Annual Performance Distribution Trend Chart (Recharts) */}
      <section
        className="bg-background-primary-default border border-border-button-default rounded-xl p-4 space-y-3"
        data-testid="annual-performance-trend-chart"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-separator-border">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-sm font-semibold text-text-primary">
              年度绩效分布趋势图
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-text-tertiary">
              <span>
                全年均分{' '}
                <strong className="text-text-primary">{annualTrendSummary.annualAvg}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                峰值 {annualTrendSummary.peakMonth} (
                <strong className="text-accent-700">{annualTrendSummary.peakScore}</strong>)
              </span>
              <span aria-hidden="true">·</span>
              <span>
                区间 {annualTrendSummary.overallMin}–{annualTrendSummary.overallMax}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Department Filter */}
            <div
              role="tablist"
              aria-label="趋势图按部门筛选"
              className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
            >
              {(
                [
                  { id: 'ALL', label: '全团队' },
                  { id: '业务 BP 组', label: '业务 BP 组' },
                  { id: 'AI 项目组', label: 'AI 项目组' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-trend-dept={tab.id}
                  aria-selected={teamFilter === tab.id}
                  onClick={() => setTeamFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    teamFilter === tab.id
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Chart Mode Toggle */}
            <div
              role="group"
              aria-label="图表视图切换"
              className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
            >
              <button
                type="button"
                onClick={() => setTrendMode('trend')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  trendMode === 'trend'
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>波动趋势</span>
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('distribution')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  trendMode === 'distribution'
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>档位分布</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="h-[248px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {trendMode === 'trend' ? (
              <ComposedChart
                data={annualTrendData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                onClick={(state) => {
                  const clickedLabel = state?.activeLabel;
                  if (clickedLabel) {
                    const found = annualTrendData.find(
                      (d) => d.monthLabel === String(clickedLabel),
                    );
                    if (found) setSelectedMonth(found.monthKey);
                  }
                }}
              >
                <defs>
                  <linearGradient id="perfMaxBandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-accent-600)" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="var(--color-accent-600)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-button-default)" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={{ stroke: 'var(--color-border-button-hover)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[60, 100]}
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={85}
                  stroke="var(--color-chart-cursor)"
                  strokeDasharray="4 4"
                  label={{
                    value: 'A 档基准 85',
                    position: 'insideTopRight',
                    fill: 'var(--color-text-secondary)',
                    fontSize: 10,
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0]?.payload as (typeof annualTrendData)[number];
                    if (!row) return null;
                    return (
                      <div className="bg-background-primary-default border border-border-button-default rounded-lg shadow-lg p-3 text-xs space-y-1.5 font-mono-tabular">
                        <div className="font-bold text-text-primary">
                          {row.monthKey} · {teamFilter === 'ALL' ? '全团队' : teamFilter}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-text-tertiary">加权均分</span>
                          <span className="font-bold text-text-primary">{row.avgScore} 分</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-text-tertiary">最高 / 最低</span>
                          <span className="text-text-secondary">
                            {row.maxScore} / {row.minScore}
                          </span>
                        </div>
                        {teamFilter === 'ALL' && (
                          <div className="pt-1 border-t border-separator-border space-y-0.5">
                            {row.bpAvg !== null && (
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-status-yellow-text">业务 BP 组</span>
                                <span className="font-semibold text-status-yellow-text">
                                  {row.bpAvg}
                                </span>
                              </div>
                            )}
                            {row.aiAvg !== null && (
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-accent-600">AI 项目组</span>
                                <span className="font-semibold text-accent-600">
                                  {row.aiAvg}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="pt-1 border-t border-separator-border text-[11px] text-text-tertiary">
                          S/A {row.highCount}人 · B+/B {row.midCount}人 · 待提升 {row.lowCount}人
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="maxScore"
                  name="最高分"
                  stroke="var(--color-accent-300)"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  fill="url(#perfMaxBandGrad)"
                />
                <Line
                  type="monotone"
                  dataKey="minScore"
                  name="最低分"
                  stroke="var(--color-border-button-hover)"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                />
                {teamFilter === 'ALL' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="bpAvg"
                      name="业务 BP 组均分"
                      stroke="var(--color-status-yellow-text)"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="aiAvg"
                      name="AI 项目组均分"
                      stroke="var(--color-accent-600)"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                  </>
                )}
                <Line
                  type="monotone"
                  dataKey="avgScore"
                  name="团队均分"
                  stroke="var(--color-text-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: 'var(--color-text-primary)', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: 'var(--color-accent-600)', stroke: 'var(--color-background-primary-default)', strokeWidth: 2 }}
                />
              </ComposedChart>
            ) : (
              <BarChart
                data={annualTrendData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                onClick={(state) => {
                  const clickedLabel = state?.activeLabel;
                  if (clickedLabel) {
                    const found = annualTrendData.find(
                      (d) => d.monthLabel === String(clickedLabel),
                    );
                    if (found) setSelectedMonth(found.monthKey);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-button-default)" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={{ stroke: 'var(--color-border-button-hover)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0]?.payload as (typeof annualTrendData)[number];
                    if (!row) return null;
                    return (
                      <div className="bg-background-primary-default border border-border-button-default rounded-lg shadow-lg p-3 text-xs space-y-1 font-mono-tabular">
                        <div className="font-bold text-text-primary">
                          {row.monthKey} · 档位分布
                        </div>
                        <div className="flex items-center justify-between gap-4 text-state-success-text">
                          <span>S / A (≥85分)</span>
                          <span className="font-bold">{row.highCount} 人</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-accent-700">
                          <span>B+ / B (70–84分)</span>
                          <span className="font-bold">{row.midCount} 人</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 text-status-yellow-text">
                          <span>C (&lt;70分)</span>
                          <span className="font-bold">{row.lowCount} 人</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="highCount"
                  stackId="dist"
                  name="S/A 档"
                  fill="var(--color-status-lime-text)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="midCount"
                  stackId="dist"
                  name="B+/B 档"
                  fill="var(--color-accent-600)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="lowCount"
                  stackId="dist"
                  name="C 档"
                  fill="var(--color-status-yellow-text)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Chart Legend Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-text-tertiary font-mono-tabular">
          {trendMode === 'trend' ? (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-text-primary inline-block" />
                <span className="text-text-secondary font-medium">综合均分</span>
              </span>
              {teamFilter === 'ALL' && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-status-yellow-text inline-block" />
                    <span>业务 BP 组</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-accent-600 inline-block" />
                    <span>AI 项目组</span>
                  </span>
                </>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-accent-400 inline-block" />
                <span>最高分 / 最低分波动带</span>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-state-success-text/85 inline-block" />
                <span>S / A (≥85分)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-accent-600 inline-block" />
                <span>B+ / B (70–84分)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-status-yellow-text inline-block" />
                <span>C (&lt;70分)</span>
              </span>
            </div>
          )}

          <span>点击月份节点可切换下方月度评分面板</span>
        </div>
      </section>

      {/* Month & Team Filter Bar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="按月份查看绩效"
          >
            {MONTHS_2026.map((m) => (
              <button
                key={m}
                type="button"
                data-perf-month={m}
                onClick={() => setSelectedMonth(m)}
                className={`px-2 py-1 text-[11px] font-mono-tabular rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedMonth === m
                    ? 'bg-accent-600 text-text-white border-accent-600 font-semibold'
                    : 'bg-background-primary-default text-text-secondary border-border-button-default hover:bg-background-secondary-default'
                }`}
              >
                {Number(m.slice(5))}月
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="按组别筛选"
            className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
          >
            {(
              [
                { id: 'ALL', label: '全员' },
                { id: '业务 BP 组', label: '业务 BP 组' },
                { id: 'AI 项目组', label: 'AI 项目组' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={teamFilter === tab.id}
                onClick={() => setTeamFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  teamFilter === tab.id
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono-tabular text-text-tertiary whitespace-nowrap shrink-0">
            权重：自评 20% · 主管 40% · 业务方 40%
          </span>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Member Monthly Roster */}
        <div className="lg:col-span-7 space-y-2.5">
          {rows.map((row) => {
            const { member, record, calc, obj } = row;
            const isSelected = activeRow?.member.id === member.id;
            const statusMeta = STATUS_META[record.status];

            return (
              <div
                key={record.id}
                data-perf-member-id={member.id}
                onClick={() => setSelectedMemberId(member.id)}
                onContextMenu={(e) => buildRowContextMenu(e, row)}
                className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-accent-50/40 border-accent-500'
                    : 'bg-background-primary-default border-border-button-default hover:border-border-button-hover'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-text-primary text-background-primary-default text-xs font-bold flex items-center justify-center shrink-0">
                      {member.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-text-primary">
                          {member.name}
                        </span>
                        <span className="text-xs text-text-tertiary truncate">
                          {member.teamGroup} · {member.role}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-text-tertiary mt-0.5">
                        目标均达成 {obj.goalAvgPct}% · 晶石 +{obj.monthCrystals} · 日报{' '}
                        {obj.monthReports} 篇
                      </div>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-2.5 shrink-0 font-mono-tabular">
                    <span className={`text-xs font-semibold ${statusMeta.color}`}>
                      {statusMeta.label}
                    </span>
                    <span className={`text-lg font-bold ${calc.gradeColor}`}>
                      {calc.weightedTotal}
                    </span>
                    <span className={`text-xs font-bold ${calc.gradeColor}`}>
                      {calc.grade}
                    </span>
                  </div>
                </div>

                {/* 4 Dimensions Weighted Breakdown */}
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 border-t border-separator-border text-xs font-mono-tabular">
                  {DIMENSION_META.map((dim) => (
                    <div key={dim.key} className="flex items-center justify-between gap-1">
                      <span className="text-text-tertiary">{dim.label}</span>
                      <span className="font-semibold text-text-primary">
                        {calc.dimWeighted[dim.key]}/{dim.max}
                      </span>
                    </div>
                  ))}
                </div>

                {/* 3-Party Completion Status */}
                <div className="mt-2.5 pt-2 border-t border-separator-border flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={
                        record.self.submitted ? 'text-accent-700 font-medium' : 'text-text-tertiary'
                      }
                    >
                      自评20% {calc.selfTotal}
                      {record.self.submitted ? ' ✓' : ' · 待评'}
                    </span>
                    <span
                      className={
                        record.manager.submitted
                          ? 'text-status-purple-text font-medium'
                          : 'text-text-tertiary'
                      }
                    >
                      主管40% {calc.managerTotal}
                      {record.manager.submitted ? ' ✓' : ' · 待评'}
                    </span>
                    <span
                      className={
                        record.business.submitted
                          ? 'text-state-success-text font-medium'
                          : 'text-text-tertiary'
                      }
                    >
                      业务40% {calc.businessTotal}
                      {record.business.submitted ? ' ✓' : ' · 待评'}
                    </span>
                  </div>

                  <span className="text-text-tertiary">右键快速校准</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Scoring & Calibration Workbench */}
        <div className="lg:col-span-5 bg-background-primary-default border border-border-button-default rounded-xl p-4 space-y-4 lg:sticky lg:top-4">
          {!activeRow ? (
            <div className="py-12 text-center text-xs text-text-tertiary">
              选择左侧成员查看并评分 {selectedMonth} 月度绩效
            </div>
          ) : (
            (() => {
              const { member, record, calc, obj } = activeRow;
              const currentPartyData = record[activeParty];
              const currentPartySubtotal = sumScores(currentPartyData.scores);
              const currentPartyWeight = PARTY_META[activeParty].weight;

              return (
                <>
                  {/* Member & Total Header */}
                  <div className="pb-3 border-b border-separator-border space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-accent-600 shrink-0" />
                        <span className="text-sm font-bold text-text-primary">
                          {member.name} · {selectedMonth} 绩效评分
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="月度绩效状态"
                          value={record.status}
                          onChange={(e) =>
                            onUpsertRecord({
                              ...record,
                              status: e.target.value as PerformanceReviewStatus,
                            })
                          }
                          className="px-2 py-1 text-[11px] bg-background-secondary-default border border-border-button-default rounded-md text-text-primary cursor-pointer"
                        >
                          <option value="draft">未开始</option>
                          <option value="in_review">评分中</option>
                          <option value="calibrated">待定档</option>
                          <option value="finalized">已归档</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleCopyPerformanceSummary(activeRow)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-text-secondary hover:text-text-primary bg-background-secondary-default border border-border-button-default rounded-md cursor-pointer"
                        >
                          {copiedId === member.id ? (
                            <Check className="w-3 h-3 text-state-success-text" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === member.id ? '已复制' : '复制'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 pt-1">
                      <div className="text-xs font-mono-tabular text-text-tertiary">
                        自评 {calc.selfTotal}×20% + 主管 {calc.managerTotal}×40% + 业务{' '}
                        {calc.businessTotal}×40%
                      </div>
                      <div className="flex items-baseline gap-1.5 font-mono-tabular">
                        <span className={`text-2xl font-bold ${calc.gradeColor}`}>
                          {calc.weightedTotal}
                        </span>
                        <span className={`text-sm font-bold ${calc.gradeColor}`}>
                          {calc.grade}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 4 Dimensions Weighted Progress Bars */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-primary">
                        四维加权汇总（满分 100）
                      </span>
                      <button
                        type="button"
                        data-testid="apply-objective-ref-btn"
                        onClick={() => handleApplyObjectiveRef(activeRow, activeParty)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:underline cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>引用目标/晶石参考分</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {DIMENSION_META.map((dim) => {
                        const val = calc.dimWeighted[dim.key];
                        const pct = Math.min(100, Math.round((val / dim.max) * 100));
                        return (
                          <div
                            key={dim.key}
                            className="p-2.5 rounded-lg bg-background-secondary-default border border-border-button-default/80 space-y-1.5"
                          >
                            <div className="flex items-center justify-between font-mono-tabular">
                              <span className="font-medium text-text-secondary">{dim.label}</span>
                              <span className="font-bold text-text-primary">
                                {val} / {dim.max}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-background-secondary-hover rounded-sm overflow-hidden">
                              <div
                                className="h-full bg-text-primary rounded-sm"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="text-[11px] font-mono-tabular text-text-tertiary flex items-center justify-between pt-0.5">
                      <span>
                        客观依据：目标达成均值 {obj.goalAvgPct}% · 晶石 +{obj.monthCrystals} · 日报{' '}
                        {obj.monthReports} 篇
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onLocateInCockpit({ type: 'member', id: member.id }, 'isometric')
                        }
                        className="inline-flex items-center gap-1 text-accent-600 hover:underline cursor-pointer"
                      >
                        <Compass className="w-3 h-3" />
                        <span>定位</span>
                      </button>
                    </div>
                  </div>

                  {/* 3-Party Evaluator Tabs */}
                  <div className="space-y-3 pt-2 border-t border-separator-border">
                    <div
                      role="tablist"
                      aria-label="评分方切换"
                      className="grid grid-cols-3 gap-1 p-1 bg-background-tertiary-default rounded-lg"
                    >
                      {(['self', 'manager', 'business'] as PerformanceEvaluatorRole[]).map(
                        (party) => {
                          const meta = PARTY_META[party];
                          const isTabActive = activeParty === party;
                          const isDone = record[party].submitted;
                          return (
                            <button
                              key={party}
                              type="button"
                              role="tab"
                              data-perf-party-tab={party}
                              aria-selected={isTabActive}
                              onClick={() => setActiveParty(party)}
                              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1 ${
                                isTabActive
                                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                                  : 'text-text-secondary hover:text-text-primary'
                              }`}
                            >
                              <span>
                                {meta.label} {meta.weightPct}%
                              </span>
                              {isDone && (
                                <CheckCircle2 className="w-3 h-3 text-state-success-text shrink-0" />
                              )}
                            </button>
                          );
                        },
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-text-tertiary">
                      <span>
                        评价人：{currentPartyData.evaluatorName}
                        {currentPartyData.updatedAt ? ` · ${currentPartyData.updatedAt}` : ''}
                      </span>
                      <span className="font-semibold text-text-primary">
                        本方小计 {currentPartySubtotal} 分（折算{' '}
                        {(currentPartySubtotal * currentPartyWeight).toFixed(1)}）
                      </span>
                    </div>

                    {/* 4 Dimension Sliders + Numeric Inputs */}
                    <div className="space-y-2.5 text-xs">
                      {DIMENSION_META.map((dim) => {
                        const scoreVal = currentPartyData.scores[dim.key];
                        return (
                          <div key={dim.key} className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-medium text-text-primary">{dim.label}</span>
                                <span className="ml-2 text-[11px] text-text-tertiary">
                                  {dim.hint}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 font-mono-tabular">
                                <input
                                  type="number"
                                  min={0}
                                  max={dim.max}
                                  aria-label={`${PARTY_META[activeParty].label}-${dim.label}`}
                                  data-perf-input={`${activeParty}-${dim.key}`}
                                  value={scoreVal}
                                  onChange={(e) =>
                                    handleUpdateScore(
                                      record,
                                      activeParty,
                                      dim.key,
                                      Number(e.target.value),
                                      dim.max,
                                    )
                                  }
                                  className="w-14 px-1.5 py-1 text-right bg-background-primary-default border border-border-button-hover rounded font-semibold text-text-primary focus:outline-none focus:border-accent-500"
                                />
                                <span className="text-[11px] text-text-tertiary">/{dim.max}</span>
                              </div>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={dim.max}
                              value={scoreVal}
                              onChange={(e) =>
                                handleUpdateScore(
                                  record,
                                  activeParty,
                                  dim.key,
                                  Number(e.target.value),
                                  dim.max,
                                )
                              }
                              className="w-full accent-accent-600 cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-text-secondary">
                        {PARTY_META[activeParty].label}评语
                      </span>
                      <textarea
                        rows={2}
                        value={currentPartyData.comment}
                        onChange={(e) =>
                          handleUpdateComment(record, activeParty, e.target.value)
                        }
                        placeholder={`填写${PARTY_META[activeParty].label}核心事实与改进建议...`}
                        className="w-full px-2.5 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-500"
                      />
                    </label>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="submit-party-review-btn"
                        onClick={() => handleSubmitParty(record, activeParty)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>
                          {currentPartyData.submitted
                            ? `更新${PARTY_META[activeParty].label}`
                            : `提交${PARTY_META[activeParty].label}`}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="finalize-month-perf-btn"
                        onClick={() => {
                          onUpsertRecord({
                            ...record,
                            status: 'finalized',
                          });
                          onNotify(
                            `已定档归档「${member.name}」${selectedMonth} 绩效：${calc.weightedTotal} 分 (${calc.grade})`,
                          );
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-state-success-text bg-state-success-base/30 hover:bg-state-success-base/60 border border-state-success-base rounded-lg cursor-pointer"
                      >
                        定档归档
                      </button>
                    </div>
                  </div>

                  {/* Calibration Note */}
                  <div className="pt-3 border-t border-separator-border space-y-1 text-xs">
                    <span className="font-medium text-text-secondary">月度校准说明</span>
                    <input
                      type="text"
                      value={record.calibrationNote ?? ''}
                      onChange={(e) =>
                        onUpsertRecord({
                          ...record,
                          calibrationNote: e.target.value,
                        })
                      }
                      placeholder="记录本月跨评委校准结论或绩效等级说明..."
                      className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-500 focus:bg-background-primary-default"
                    />
                  </div>
                </>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
