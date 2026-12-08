import {
  AiAgentWorker,
  DailyReportEntry,
  FdeMember,
  FdeProject,
  FdeTask,
  HealthStatus,
  KnowledgeTowerLayer,
  MonthlyPerformanceRecord,
  OkrCanvasNode,
  PerformanceDimensionScores,
  ProjectIssue,
  RawRequirement,
} from '../types/fde';

export interface MemberMetrics {
  member: FdeMember;
  assignedHours: number;
  loadPct: number;
  freeHours: number;
  status: HealthStatus;
  tasks: FdeTask[];
  bottleneckCount: number;
}

export interface BottleneckAlert {
  id: string;
  severity: 'critical' | 'warning';
  entityType: 'member' | 'project';
  entityId: string;
  title: string;
  detail: string;
  suggestedTask?: FdeTask;
  suggestedTargetMember?: MemberMetrics;
}

export function computeMemberMetrics(
  members: FdeMember[],
  tasks: FdeTask[],
): MemberMetrics[] {
  return members.map((member) => {
    const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
    const assignedHours = memberTasks.reduce((sum, t) => sum + t.hours, 0);
    const loadPct = Math.round((assignedHours / member.capacityHours) * 100);
    const freeHours = Math.max(0, member.capacityHours - assignedHours);
    const bottleneckCount = memberTasks.filter((t) => t.isBottleneck).length;

    let status: HealthStatus = 'nominal';
    if (loadPct > 100) {
      status = 'critical';
    } else if (loadPct >= 88) {
      status = 'warning';
    }

    return {
      member,
      assignedHours,
      loadPct,
      freeHours,
      status,
      tasks: memberTasks,
      bottleneckCount,
    };
  });
}

export function computeBottlenecks(
  projects: FdeProject[],
  memberMetrics: MemberMetrics[],
  tasks: FdeTask[],
): BottleneckAlert[] {
  const alerts: BottleneckAlert[] = [];

  const activeMemberMetrics = memberMetrics.filter(
    (m) => m.member.employmentStatus !== 'resigned',
  );

  const availablePool = [...activeMemberMetrics]
    .filter((m) => m.loadPct < 80)
    .sort((a, b) => a.loadPct - b.loadPct);

  // Overloaded members
  for (const mm of activeMemberMetrics) {
    if (mm.loadPct > 100) {
      const candidateTask =
        [...mm.tasks].sort((a, b) => Number(Boolean(b.isBottleneck)) - Number(Boolean(a.isBottleneck)) || b.hours - a.hours)[0];

      const bestTarget = availablePool.find(
        (cand) => cand.member.id !== mm.member.id && cand.assignedHours + (candidateTask?.hours ?? 0) <= cand.member.capacityHours + 4,
      ) ?? availablePool[0];

      alerts.push({
        id: `alert-member-${mm.member.id}`,
        severity: 'critical',
        entityType: 'member',
        entityId: mm.member.id,
        title: `${mm.member.name} 负荷超载 ${mm.loadPct}%`,
        detail: `已排期 ${mm.assignedHours}h / 标准 ${mm.member.capacityHours}h，存在 ${mm.tasks.length} 项并行交付`,
        suggestedTask: candidateTask,
        suggestedTargetMember: bestTarget,
      });
    } else if (mm.loadPct >= 90) {
      alerts.push({
        id: `alert-member-warn-${mm.member.id}`,
        severity: 'warning',
        entityType: 'member',
        entityId: mm.member.id,
        title: `${mm.member.name} 临近满载 ${mm.loadPct}%`,
        detail: `仅余 ${mm.freeHours}h 缓冲空间，突发排障易引发延期`,
      });
    }
  }

  // Blocked or lagging projects
  for (const proj of projects) {
    const gap = proj.targetProgress - proj.progress;
    if (proj.status === 'critical' || gap >= 10) {
      const projTasks = tasks.filter((t) => t.projectId === proj.id);
      const bottleneckTask = projTasks.find((t) => t.isBottleneck) ?? projTasks[0];
      const bestTarget = availablePool.find(
        (cand) => cand.member.id !== bottleneckTask?.assigneeId,
      );

      alerts.push({
        id: `alert-proj-${proj.id}`,
        severity: 'critical',
        entityType: 'project',
        entityId: proj.id,
        title: `${proj.name} 进度滞后 ${gap}%`,
        detail: proj.blockerSummary ?? `距 SLA 节点仅剩 ${proj.slaDaysLeft} 天，需关注交付阻塞`,
        suggestedTask: bottleneckTask,
        suggestedTargetMember: bestTarget,
      });
    } else if (proj.status === 'warning') {
      alerts.push({
        id: `alert-proj-warn-${proj.id}`,
        severity: 'warning',
        entityType: 'project',
        entityId: proj.id,
        title: `${proj.name} SLA 临期预警`,
        detail: proj.blockerSummary ?? `剩余 ${proj.slaDaysLeft} 天交付窗口`,
      });
    }
  }

  return alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));
}

export const STATUS_META: Record<
  HealthStatus,
  {
    label: string;
    textColor: string;
    bgColor: string;
    borderColor: string;
    accentHex: string;
    topFaceHex: string;
    leftFaceHex: string;
    rightFaceHex: string;
  }
> = {
  nominal: {
    label: '正常推进',
    textColor: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    accentHex: '#16A34A',
    topFaceHex: '#22C55E',
    leftFaceHex: '#16A34A',
    rightFaceHex: '#15803D',
  },
  warning: {
    label: '临期承压',
    textColor: 'text-amber-700',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    accentHex: '#D97706',
    topFaceHex: '#F59E0B',
    leftFaceHex: '#D97706',
    rightFaceHex: '#B45309',
  },
  critical: {
    label: '瓶颈阻塞',
    textColor: 'text-red-700',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    accentHex: '#DC2626',
    topFaceHex: '#EF4444',
    leftFaceHex: '#DC2626',
    rightFaceHex: '#B91C1C',
  },
};

export type KnowledgeMaintenanceKind = 'low-storage' | 'high-access' | 'both' | null;

export const HIGH_ACCESS_THRESHOLD = 130;

export function evaluateKnowledgeLayerMaintenance(layer: KnowledgeTowerLayer): {
  isLowStorage: boolean;
  isHighAccess: boolean;
  needsMaintenance: boolean;
  kind: KnowledgeMaintenanceKind;
  shortTag: string | null;
} {
  const isLowStorage = layer.items.length < layer.minTargetItems;
  const isHighAccess = layer.accessFrequency >= HIGH_ACCESS_THRESHOLD;
  const needsMaintenance = isLowStorage || isHighAccess;
  const kind: KnowledgeMaintenanceKind =
    isLowStorage && isHighAccess
      ? 'both'
      : isLowStorage
      ? 'low-storage'
      : isHighAccess
      ? 'high-access'
      : null;
  const shortTag =
    kind === 'both'
      ? '低存/高频'
      : kind === 'low-storage'
      ? '低存'
      : kind === 'high-access'
      ? '高频'
      : null;
  return { isLowStorage, isHighAccess, needsMaintenance, kind, shortTag };
}

export const AI_AGENT_STATUS_META: Record<
  'running' | 'busy' | 'paused',
  {
    label: string;
    textColor: string;
    accentHex: string;
  }
> = {
  running: {
    label: '运行中',
    textColor: 'text-emerald-700',
    accentHex: '#059669',
  },
  busy: {
    label: '高并发',
    textColor: 'text-amber-700',
    accentHex: '#D97706',
  },
  paused: {
    label: '已暂停',
    textColor: 'text-slate-500',
    accentHex: '#64748B',
  },
};

export function sumScores(scores: PerformanceDimensionScores): number {
  return Number(
    (
      scores.values +
      scores.goalAttainment +
      scores.contribution +
      scores.bonus
    ).toFixed(1),
  );
}

export function computeWeightedPerformance(record: MonthlyPerformanceRecord) {
  const selfTotal = sumScores(record.self.scores);
  const managerTotal = sumScores(record.manager.scores);
  const businessTotal = sumScores(record.business.scores);

  const weightedTotal = Number(
    (selfTotal * 0.2 + managerTotal * 0.4 + businessTotal * 0.4).toFixed(1),
  );

  const dimWeighted: PerformanceDimensionScores = {
    values: Number(
      (
        record.self.scores.values * 0.2 +
        record.manager.scores.values * 0.4 +
        record.business.scores.values * 0.4
      ).toFixed(1),
    ),
    goalAttainment: Number(
      (
        record.self.scores.goalAttainment * 0.2 +
        record.manager.scores.goalAttainment * 0.4 +
        record.business.scores.goalAttainment * 0.4
      ).toFixed(1),
    ),
    contribution: Number(
      (
        record.self.scores.contribution * 0.2 +
        record.manager.scores.contribution * 0.4 +
        record.business.scores.contribution * 0.4
      ).toFixed(1),
    ),
    bonus: Number(
      (
        record.self.scores.bonus * 0.2 +
        record.manager.scores.bonus * 0.4 +
        record.business.scores.bonus * 0.4
      ).toFixed(1),
    ),
  };

  let grade: 'S' | 'A' | 'B+' | 'B' | 'C' = 'B';
  let gradeColor = 'text-slate-700';
  if (weightedTotal >= 90) {
    grade = 'S';
    gradeColor = 'text-emerald-700';
  } else if (weightedTotal >= 85) {
    grade = 'A';
    gradeColor = 'text-blue-700';
  } else if (weightedTotal >= 78) {
    grade = 'B+';
    gradeColor = 'text-indigo-700';
  } else if (weightedTotal >= 70) {
    grade = 'B';
    gradeColor = 'text-amber-700';
  } else {
    grade = 'C';
    gradeColor = 'text-red-600';
  }

  return {
    selfTotal,
    managerTotal,
    businessTotal,
    weightedTotal,
    dimWeighted,
    grade,
    gradeColor,
  };
}

export type CockpitKpiKey =
  | 'requirements-funnel'
  | 'monthly-goal'
  | 'open-risks'
  | 'avg-load'
  | 'knowledge-docs'
  | 'monthly-performance';

export type CockpitMatrixKey =
  | 'requirements-okr'
  | 'performance-crystals'
  | 'knowledge-agents'
  | 'issues-dispatch';

export function computeCockpitUrgencyScores(params: {
  projects: FdeProject[];
  tasks: FdeTask[];
  memberMetrics: MemberMetrics[];
  dailyReports: DailyReportEntry[];
  requirements: RawRequirement[];
  okrNodes: OkrCanvasNode[];
  knowledgeLayers: KnowledgeTowerLayer[];
  aiAgents: AiAgentWorker[];
  issues: ProjectIssue[];
  performanceRecords: MonthlyPerformanceRecord[];
  overloadThresholdPct: number;
}) {
  const {
    projects,
    tasks,
    memberMetrics,
    dailyReports,
    requirements,
    okrNodes,
    knowledgeLayers,
    aiAgents,
    issues,
    performanceRecords,
    overloadThresholdPct,
  } = params;

  const bottleneckTaskCount = tasks.filter(
    (t) => t.isBottleneck || Boolean(t.blockerNote),
  ).length;
  const criticalProjectCount = projects.filter((p) => p.status === 'critical').length;
  const warningProjectCount = projects.filter((p) => p.status === 'warning').length;
  const unresolvedRisks = dailyReports
    .flatMap((r) => r.risks)
    .filter((rk) => !rk.resolved);
  const unresolvedRiskCount = unresolvedRisks.length;
  const criticalRiskCount = unresolvedRisks.filter(
    (rk) => rk.severity === 'critical',
  ).length;
  const openTodosCount = dailyReports
    .flatMap((r) => r.todos)
    .filter((td) => !td.done).length;
  const activeMemberMetrics = memberMetrics.filter(
    (m) => m.member.employmentStatus !== 'resigned',
  );
  const overloadedMemberCount = activeMemberMetrics.filter(
    (m) => m.loadPct > overloadThresholdPct,
  ).length;
  const avgLoadPct = Math.round(
    activeMemberMetrics.reduce((s, m) => s + m.loadPct, 0) /
      Math.max(1, activeMemberMetrics.length),
  );

  const pendingReqCount = requirements.filter(
    (r) => r.status === 'new' || r.status === 'triaging',
  ).length;
  const highPendingReqCount = requirements.filter(
    (r) => (r.status === 'new' || r.status === 'triaging') && r.priority === '高',
  ).length;

  const atRiskOkrCount = okrNodes.filter((n) => n.status === 'at_risk').length;
  const okrAvgPct =
    okrNodes.length > 0
      ? Math.round(
          okrNodes.reduce((s, n) => s + n.progressPct, 0) / okrNodes.length,
        )
      : 100;

  const lowStorageLayersCount = knowledgeLayers.filter(
    (l) => evaluateKnowledgeLayerMaintenance(l).isLowStorage,
  ).length;
  const maintenanceLayersCount = knowledgeLayers.filter(
    (l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance,
  ).length;

  const pausedAgentsCount = aiAgents.filter((a) => a.status === 'paused').length;
  const busyAgentsCount = aiAgents.filter((a) => a.status === 'busy').length;
  const totalPendingAgentQueue = aiAgents.reduce(
    (s, a) => s + a.pendingQueue,
    0,
  );

  const openIssues = issues.filter(
    (i) => i.status !== 'merged' && i.status !== 'closed',
  );
  const highOpenIssueCount = openIssues.filter((i) => i.priority === '高').length;

  const decRecords = performanceRecords.filter((r) => r.month === '2026-12');
  const unfinalizedPerfCount = decRecords.filter(
    (r) => r.status !== 'finalized',
  ).length;
  const latestPerfAvg =
    decRecords.length > 0
      ? decRecords.reduce(
          (s, r) => s + computeWeightedPerformance(r).weightedTotal,
          0,
        ) / decRecords.length
      : 90;

  const kpiScores: Record<CockpitKpiKey, number> = {
    'open-risks':
      unresolvedRiskCount * 28 +
      criticalRiskCount * 40 +
      criticalProjectCount * 35 +
      warningProjectCount * 12 +
      overloadedMemberCount * 28,
    'avg-load':
      bottleneckTaskCount * 34 +
      overloadedMemberCount * 28 +
      (avgLoadPct >= overloadThresholdPct ? 30 : 0) +
      openTodosCount * 5,
    'requirements-funnel': highPendingReqCount * 32 + pendingReqCount * 14,
    'monthly-goal':
      atRiskOkrCount * 38 +
      (okrAvgPct < 60 ? 22 : 0) +
      Math.max(0, Math.round((80 - okrAvgPct) * 0.5)),
    'knowledge-docs':
      lowStorageLayersCount * 22 + maintenanceLayersCount * 10,
    'monthly-performance':
      unfinalizedPerfCount * 14 + (latestPerfAvg < 82 ? 24 : 0),
  };

  const matrixScores: Record<CockpitMatrixKey, number> = {
    'issues-dispatch':
      bottleneckTaskCount * 36 +
      criticalProjectCount * 30 +
      highOpenIssueCount * 30 +
      openIssues.length * 10,
    'requirements-okr':
      atRiskOkrCount * 38 + highPendingReqCount * 32 + pendingReqCount * 12,
    'knowledge-agents':
      lowStorageLayersCount * 24 +
      pausedAgentsCount * 24 +
      busyAgentsCount * 8 +
      totalPendingAgentQueue * 4,
    'performance-crystals':
      unfinalizedPerfCount * 14 + (latestPerfAvg < 82 ? 24 : 0),
  };

  return {
    summary: {
      bottleneckTaskCount,
      criticalProjectCount,
      unresolvedRiskCount,
      criticalRiskCount,
      overloadedMemberCount,
      atRiskOkrCount,
      highPendingReqCount,
      highOpenIssueCount,
    },
    kpiScores,
    matrixScores,
  };
}



