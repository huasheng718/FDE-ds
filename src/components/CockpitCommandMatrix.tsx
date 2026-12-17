import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  FolderGit2,
  Gem,
  HelpCircle,
  Inbox,
  RefreshCw,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KNOWLEDGE_CATEGORIES } from '../config/workspaceConfig';
import {
  AiAgentWorker,
  DispatchRecord,
  FdeMember,
  FdeTask,
  KnowledgeTowerLayer,
  MemberDossier,
  MemberProbationPlan,
  MonthlyPerformanceRecord,
  OkrCanvasNode,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  ProjectIssue,
  RawRequirement,
  SelectedEntity,
  WorkbenchView,
} from '../types/fde';
import {
  AI_AGENT_STATUS_META,
  CockpitMatrixKey,
  computeWeightedPerformance,
  evaluateKnowledgeLayerMaintenance,
} from '../utils/fdeMetrics';
import { TASK_PRIORITY_ORDER } from '../config/enums';

interface CockpitCommandMatrixProps {
  requirements: RawRequirement[];
  okrNodes: OkrCanvasNode[];
  probationPlans: MemberProbationPlan[];
  performanceRecords: MonthlyPerformanceRecord[];
  members: FdeMember[];
  dossiers: MemberDossier[];
  knowledgeLayers: KnowledgeTowerLayer[];
  aiAgents: AiAgentWorker[];
  issues: ProjectIssue[];
  dispatchLogs: DispatchRecord[];
  tasks?: FdeTask[];
  autoOrganized?: boolean;
  matrixScores?: Record<CockpitMatrixKey, number>;
  onToggleAutoOrganize?: () => void;
  onOpenDispatch?: (opts?: { taskId?: string; reason?: string }) => void;
  onNavigateView: (view: WorkbenchView) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onRunAiAgentCycle: (agentId: string) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

const DEFAULT_MATRIX_ORDER: CockpitMatrixKey[] = [
  'requirements-okr',
  'performance-crystals',
  'knowledge-agents',
  'issues-dispatch',
];

const PERF_MONTHS_SHORT = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

export const CockpitCommandMatrix = React.memo(function CockpitCommandMatrix({
  requirements,
  okrNodes,
  probationPlans,
  performanceRecords,
  members,
  dossiers,
  knowledgeLayers,
  aiAgents,
  issues,
  dispatchLogs,
  tasks = [],
  autoOrganized = false,
  matrixScores,
  onToggleAutoOrganize,
  onOpenDispatch,
  onNavigateView,
  onLocateInCockpit,
  onRunAiAgentCycle,
  onOpenContextMenu,
}: CockpitCommandMatrixProps) {
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // 1. Requirements & OKR summary (urgent first when autoOrganized)
  const reqStats = useMemo(() => {
    const newCount = requirements.filter((r) => r.status === 'new').length;
    const triagingCount = requirements.filter((r) => r.status === 'triaging').length;
    const plannedCount = requirements.filter((r) => r.status === 'planned').length;
    const statusOrder = { new: 0, triaging: 1, planned: 2, deferred: 3 } as const;
    const priorityQueue = requirements
      .filter((r) => r.status !== 'deferred')
      .sort((a, b) => {
        if (autoOrganized) {
          const pDiff = TASK_PRIORITY_ORDER[a.priority] - TASK_PRIORITY_ORDER[b.priority];
          if (pDiff !== 0) return pDiff;
        }
        return statusOrder[a.status] - statusOrder[b.status];
      })
      .slice(0, 3);
    return { newCount, triagingCount, plannedCount, priorityQueue };
  }, [requirements, autoOrganized]);

  const okrSummary = useMemo(() => {
    const centerNode = okrNodes.find((n) => n.level === 'center');
    const deptNodes = [...okrNodes.filter((n) => n.level === 'department')].sort(
      (a, b) => {
        if (!autoOrganized) return 0;
        const aRisk = a.status === 'at_risk' ? 0 : 1;
        const bRisk = b.status === 'at_risk' ? 0 : 1;
        if (aRisk !== bRisk) return aRisk - bRisk;
        return a.progressPct - b.progressPct;
      },
    );
    const personalNodes = okrNodes.filter((n) => n.level === 'personal');
    const avgPct =
      okrNodes.length > 0
        ? Math.round(okrNodes.reduce((s, n) => s + n.progressPct, 0) / okrNodes.length)
        : 0;
    const activeProbation = probationPlans.filter((p) => p.enabled);
    return { centerNode, deptNodes, personalCount: personalNodes.length, avgPct, activeProbation };
  }, [okrNodes, probationPlans, autoOrganized]);

  // 2. Performance 6-month mini trend & latest crystals
  const perfSnapshot = useMemo(() => {
    const monthSeries = PERF_MONTHS_SHORT.map((monthKey) => {
      const monthRecs = performanceRecords.filter((r) => r.month === monthKey);
      const avg =
        monthRecs.length > 0
          ? Number(
              (
                monthRecs.reduce((s, r) => s + computeWeightedPerformance(r).weightedTotal, 0) /
                monthRecs.length
              ).toFixed(1),
            )
          : 83.5;
      return {
        monthKey,
        label: `${Number(monthKey.slice(5))}月`,
        avg,
      };
    });

    const latestRecs = performanceRecords.filter((r) => r.month === '2026-12');
    const latestAvg =
      latestRecs.length > 0
        ? Number(
            (
              latestRecs.reduce((s, r) => s + computeWeightedPerformance(r).weightedTotal, 0) /
              latestRecs.length
            ).toFixed(1),
          )
        : 0;
    const saCount = latestRecs.filter((r) => {
      const g = computeWeightedPerformance(r).grade;
      return g === 'S' || g === 'A';
    }).length;
    const finalizedCount = latestRecs.filter((r) => r.status === 'finalized').length;

    return { monthSeries, latestAvg, saCount, finalizedCount, totalLatest: latestRecs.length };
  }, [performanceRecords]);

  const recentCrystals = useMemo(() => {
    const list = dossiers.flatMap((d) => {
      const member = memberMap.get(d.memberId);
      return (d.crystalRecords ?? []).map((cr) => ({
        ...cr,
        memberId: d.memberId,
        memberName: member?.name ?? d.memberId,
      }));
    });
    return list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);
  }, [dossiers, memberMap]);

  // 3. Knowledge 6 Categories summary & AI Agents (maintenance & busy/paused first when autoOrganized)
  const categoryStats = useMemo(() => {
    const layerMap = new Map(knowledgeLayers.map((l) => [l.id, l]));
    const list = KNOWLEDGE_CATEGORIES.map((cat) => {
      const layers = cat.layerIds
        .map((id) => layerMap.get(id))
        .filter((l): l is KnowledgeTowerLayer => Boolean(l));
      const docCount = layers.reduce((s, l) => s + l.items.length, 0);
      const maintCount = layers.filter(
        (l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance,
      ).length;
      return {
        ...cat,
        docCount,
        maintCount,
      };
    });
    return autoOrganized
      ? [...list].sort((a, b) => b.maintCount - a.maintCount || a.docCount - b.docCount)
      : list;
  }, [knowledgeLayers, autoOrganized]);

  const orderedAgents = useMemo(() => {
    if (!autoOrganized) return aiAgents;
    const statusOrder = { paused: 0, busy: 1, running: 2 } as const;
    return [...aiAgents].sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        b.pendingQueue - a.pendingQueue,
    );
  }, [aiAgents, autoOrganized]);

  // 4. Blocked tasks & Active Issues
  const bottleneckTasks = useMemo(() => {
    return tasks
      .filter((t) => t.isBottleneck || Boolean(t.blockerNote))
      .sort(
        (a, b) =>
          TASK_PRIORITY_ORDER[a.priority] - TASK_PRIORITY_ORDER[b.priority] || b.hours - a.hours,
      );
  }, [tasks]);

  const activeIssues = useMemo(() => {
    const statusRank = {
      open: 0,
      reviewing: 1,
      pr_submitted: 2,
      merged: 3,
      closed: 4,
    } as const;
    return issues
      .filter((i) => i.status !== 'closed')
      .sort((a, b) => {
        if (autoOrganized) {
          const pDiff = TASK_PRIORITY_ORDER[a.priority] - TASK_PRIORITY_ORDER[b.priority];
          if (pDiff !== 0) return pDiff;
          const sDiff = statusRank[a.status] - statusRank[b.status];
          if (sDiff !== 0) return sDiff;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .slice(0, autoOrganized && bottleneckTasks.length > 0 ? 2 : 3);
  }, [issues, autoOrganized, bottleneckTasks.length]);

  const recentDispatches = useMemo(() => dispatchLogs.slice(0, 2), [dispatchLogs]);

  const orderedColumnKeys = useMemo(() => {
    if (!autoOrganized || !matrixScores) return DEFAULT_MATRIX_ORDER;
    return [...DEFAULT_MATRIX_ORDER].sort(
      (a, b) => (matrixScores[b] ?? 0) - (matrixScores[a] ?? 0),
    );
  }, [autoOrganized, matrixScores]);

  const renderPriorityBadge = (key: CockpitMatrixKey, idx: number) => {
    if (!autoOrganized) return null;
    const score = matrixScores?.[key] ?? 0;
    if (score <= 0) return null;
    return (
      <span
        className={`text-[11px] font-mono-tabular font-semibold ${
          idx === 0 ? 'text-text-error-primary' : idx === 1 ? 'text-status-yellow-text' : 'text-text-tertiary'
        }`}
      >
        #{idx + 1}
      </span>
    );
  };

  return (
    <div className="space-y-2.5" data-testid="cockpit-command-matrix-wrapper">
      {onToggleAutoOrganize && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-xs font-semibold text-text-primary">全域协同矩阵</span>
          <button
            type="button"
            data-testid="matrix-auto-organize-btn"
            aria-pressed={autoOrganized}
            onClick={onToggleAutoOrganize}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoOrganized
                ? 'bg-accent-600 text-text-white border-accent-600 hover:bg-accent-700'
                : 'bg-background-primary-default text-text-secondary border-border-button-default hover:bg-background-secondary-default'
            }`}
          >
            <ArrowDownWideNarrow className="w-3.5 h-3.5" />
            <span>{autoOrganized ? '还原排序' : '自动整理'}</span>
          </button>
        </div>
      )}

      <div
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
        data-testid="cockpit-command-matrix"
      >
        {orderedColumnKeys.map((colKey, colIndex) => {
          if (colKey === 'requirements-okr') {
            return (
              <section
                key={colKey}
                data-matrix-col={colKey}
                className={`bg-background-primary-default border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                  autoOrganized && colIndex === 0 && (matrixScores?.[colKey] ?? 0) > 0
                    ? 'border-border-error-default/70'
                    : 'border-border-button-default'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-separator-border">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-accent-600 shrink-0" />
                      <span>需求与 OKR 拆解</span>
                      {renderPriorityBadge(colKey, colIndex)}
                    </h2>
            <button
              type="button"
              onClick={() => onNavigateView('goals')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>画布</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Funnel Metrics */}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-background-secondary-default rounded-lg p-2 border border-separator-border font-mono-tabular">
            <button
              type="button"
              onClick={() => onNavigateView('requirements')}
              className="hover:bg-background-primary-default rounded py-1 transition-colors cursor-pointer"
            >
              <div className="text-sm font-bold text-status-yellow-text">{reqStats.newCount}</div>
              <div className="text-[11px] text-text-tertiary">待评估</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('requirements')}
              className="hover:bg-background-primary-default rounded py-1 transition-colors cursor-pointer"
            >
              <div className="text-sm font-bold text-accent-600">{reqStats.plannedCount}</div>
              <div className="text-[11px] text-text-tertiary">已入目标</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('goals')}
              className="hover:bg-background-primary-default rounded py-1 transition-colors cursor-pointer"
            >
              <div className="text-sm font-bold text-text-primary">{okrSummary.avgPct}%</div>
              <div className="text-[11px] text-text-tertiary">OKR 均度</div>
            </button>
          </div>

          {/* Center & Dept OKR Progress */}
          <div className="mt-3 space-y-2">
            {okrSummary.centerNode && (
              <button
                type="button"
                onClick={() => onNavigateView('goals')}
                onContextMenu={(e) =>
                  onOpenContextMenu(e, {
                    title: okrSummary.centerNode!.title,
                    subtitle: `中心年度 OKR · ${okrSummary.centerNode!.progressPct}%`,
                    actions: [
                      {
                        id: 'open-okr',
                        label: '进入 OKR 无限画布',
                        tone: 'primary',
                        onSelect: () => onNavigateView('goals'),
                      },
                    ],
                  })
                }
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-text-primary truncate group-hover:text-accent-600">
                    中心 · {okrSummary.centerNode.title}
                  </span>
                  <span className="font-mono-tabular font-semibold text-accent-600 shrink-0">
                    {okrSummary.centerNode.progressPct}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-background-tertiary-default rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-accent-600 rounded-sm"
                    style={{ width: `${Math.min(100, okrSummary.centerNode.progressPct)}%` }}
                  />
                </div>
              </button>
            )}

            {okrSummary.deptNodes.slice(0, 2).map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => onNavigateView('goals')}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-text-secondary truncate group-hover:text-text-primary">
                    {node.department} · {node.title}
                  </span>
                  <span className="font-mono-tabular text-text-secondary shrink-0">
                    {node.progressPct}%
                  </span>
                </div>
                <div className="mt-1 h-1 w-full bg-background-tertiary-default rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-accent-600 rounded-sm"
                    style={{ width: `${Math.min(100, node.progressPct)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          {/* Priority Requirement Feed */}
          <div className="mt-3 pt-2.5 border-t border-separator-border space-y-1.5">
            {reqStats.priorityQueue.slice(0, 2).map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => onNavigateView('requirements')}
                onContextMenu={(e) =>
                  onOpenContextMenu(e, {
                    title: req.title,
                    subtitle: `${req.code} · ${req.requesterDept}`,
                    actions: [
                      {
                        id: 'open-req',
                        label: '在需求池规划目标',
                        tone: 'primary',
                        onSelect: () => onNavigateView('requirements'),
                      },
                      ...(req.projectId
                        ? [
                            {
                              id: 'locate-req-proj',
                              label: '在驾驶舱定位关联矿区',
                              onSelect: () =>
                                onLocateInCockpit(
                                  { type: 'project', id: req.projectId! },
                                  'isometric',
                                ),
                            },
                          ]
                        : []),
                    ],
                  })
                }
                className="w-full flex items-center justify-between gap-2 text-left text-[11px] px-2 py-1.5 rounded-md hover:bg-background-secondary-default transition-colors cursor-pointer"
              >
                <span className="truncate text-text-secondary font-medium">
                  <span className="font-mono-tabular text-text-tertiary mr-1.5">{req.code}</span>
                  {req.title}
                </span>
                <span
                  className={`shrink-0 font-medium ${
                    req.status === 'new'
                      ? 'text-status-yellow-text'
                      : req.status === 'triaging'
                      ? 'text-accent-600'
                      : 'text-state-success-text'
                  }`}
                >
                  {req.status === 'new'
                    ? '待评估'
                    : req.status === 'triaging'
                    ? '拆解中'
                    : '已排期'}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2.5 border-t border-separator-border flex items-center justify-between text-[11px] text-text-tertiary font-mono-tabular">
          <span>
            个人 OKR {okrSummary.personalCount} · 试用期 {okrSummary.activeProbation.length} 人
          </span>
          <button
            type="button"
            onClick={() => onNavigateView('requirements')}
            className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
          >
            <Inbox className="w-3 h-3" />
            <span>需求池</span>
          </button>
        </div>
      </section>
            );
          }

          if (colKey === 'performance-crystals') {
            return (
              <section
                key={colKey}
                data-matrix-col={colKey}
                className={`bg-background-primary-default border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                  autoOrganized && colIndex === 0 && (matrixScores?.[colKey] ?? 0) > 0
                    ? 'border-border-error-default/70'
                    : 'border-border-button-default'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-separator-border">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-state-success-text shrink-0" />
                      <span>月度绩效与晶石</span>
                      {renderPriorityBadge(colKey, colIndex)}
                    </h2>
            <button
              type="button"
              onClick={() => onNavigateView('performance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>评分</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div>
              <span className="text-2xl font-bold font-mono-tabular text-text-primary">
                {perfSnapshot.latestAvg}
              </span>
              <span className="ml-1.5 text-[11px] text-text-tertiary">12月均分</span>
            </div>
            <div className="text-[11px] font-mono-tabular text-text-tertiary">
              <span>S/A {perfSnapshot.saCount}人</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>定档 {perfSnapshot.finalizedCount}/{perfSnapshot.totalLatest}</span>
            </div>
          </div>

          {/* 6-month mini bar trend */}
          <div className="mt-2 h-[88px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={perfSnapshot.monthSeries}
                margin={{ top: 6, right: 2, left: 2, bottom: 0 }}
                onClick={() => onNavigateView('performance')}
              >
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={[70, 100]} hide />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as { monthKey: string; avg: number };
                    return (
                      <div className="bg-text-primary text-background-primary-default px-2 py-1 rounded text-[11px] font-mono-tabular shadow">
                        {d.monthKey}: {d.avg} 分
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="avg"
                  fill="#2563eb"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={20}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Recent Crystal Acquisitions */}
          <div className="mt-2.5 pt-2.5 border-t border-separator-border space-y-1.5">
            {recentCrystals.map((cr) => (
              <button
                key={cr.id}
                type="button"
                onClick={() => onNavigateView('members')}
                onContextMenu={(e) =>
                  onOpenContextMenu(e, {
                    title: cr.title,
                    subtitle: `${cr.memberName} · +${cr.crystals} 晶石 · ${cr.layerLabel}`,
                    actions: [
                      {
                        id: 'open-dossier',
                        label: `打开 ${cr.memberName} 一人一档`,
                        tone: 'primary',
                        onSelect: () => onNavigateView('members'),
                      },
                      {
                        id: 'locate-member',
                        label: '在 2.5D 舞台定位成员',
                        onSelect: () =>
                          onLocateInCockpit({ type: 'member', id: cr.memberId }, 'isometric'),
                      },
                    ],
                  })
                }
                className="w-full flex items-center justify-between gap-2 text-left text-[11px] px-2 py-1.5 rounded-md hover:bg-background-secondary-default transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Gem className="w-3 h-3 text-status-cyan-text shrink-0" />
                  <span className="font-medium text-text-primary shrink-0">{cr.memberName}</span>
                  <span className="text-text-tertiary truncate">{cr.title}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-status-cyan-text shrink-0">
                  +{cr.crystals}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2.5 border-t border-separator-border flex items-center justify-between text-[11px] text-text-tertiary font-mono-tabular">
          <span>自评20% · 主管40% · 业务40%</span>
          <button
            type="button"
            onClick={() => onNavigateView('members')}
            className="font-medium text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
          >
            一人一档
          </button>
        </div>
      </section>
            );
          }

          if (colKey === 'knowledge-agents') {
            return (
              <section
                key={colKey}
                data-matrix-col={colKey}
                className={`bg-background-primary-default border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                  autoOrganized && colIndex === 0 && (matrixScores?.[colKey] ?? 0) > 0
                    ? 'border-border-error-default/70'
                    : 'border-border-button-default'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-separator-border">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-status-cyan-text shrink-0" />
                      <span>知识目录与 Agent</span>
                      {renderPriorityBadge(colKey, colIndex)}
                    </h2>
            <button
              type="button"
              onClick={() => onNavigateView('knowledge')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>目录</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* 6 Knowledge Folders Grid */}
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {categoryStats.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  onLocateInCockpit(
                    { type: 'knowledge-tower', layerId: cat.defaultLayerId },
                    'blueprint',
                  )
                }
                onContextMenu={(e) =>
                  onOpenContextMenu(e, {
                    title: cat.label,
                    subtitle: `${cat.docCount} 篇 · ${cat.maintCount} 层待维护`,
                    actions: [
                      {
                        id: 'locate-tower',
                        label: '在 2.5D 知识塔定位',
                        tone: 'primary',
                        onSelect: () =>
                          onLocateInCockpit(
                            { type: 'knowledge-tower', layerId: cat.defaultLayerId },
                            'blueprint',
                          ),
                      },
                      {
                        id: 'open-kb',
                        label: '进入知识库文件夹',
                        onSelect: () => onNavigateView('knowledge'),
                      },
                    ],
                  })
                }
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-border-button-default/80 hover:border-accent-400 hover:bg-accent-50/30 text-left text-[11px] transition-colors cursor-pointer"
              >
                <span className="truncate font-medium text-text-primary">{cat.label}</span>
                <span className="font-mono-tabular shrink-0 flex items-center gap-1">
                  {cat.maintCount > 0 && (
                    <span className="text-status-yellow-text font-semibold">!</span>
                  )}
                  <span className="text-text-secondary">{cat.docCount}</span>
                </span>
              </button>
            ))}
          </div>

          {/* AI Agents Live Duty */}
          <div className="mt-3 pt-2.5 border-t border-separator-border space-y-1">
            {orderedAgents.map((agent) => {
              const meta = AI_AGENT_STATUS_META[agent.status];
              return (
                <div
                  key={agent.id}
                  onContextMenu={(e) =>
                    onOpenContextMenu(e, {
                      title: `${agent.name} · ${agent.role}`,
                      subtitle: `${meta.label} · 今日 ${agent.tasksCompletedToday} 次`,
                      actions: [
                        {
                          id: 'run-agent',
                          label: '立即巡检一次',
                          tone: 'primary',
                          onSelect: () => onRunAiAgentCycle(agent.id),
                        },
                        {
                          id: 'locate-agent',
                          label: '在 2.5D 舞台定位',
                          onSelect: () =>
                            onLocateInCockpit({ type: 'agent', id: agent.id }, 'isometric'),
                        },
                      ],
                    })
                  }
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-background-secondary-default text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onLocateInCockpit({ type: 'agent', id: agent.id }, 'isometric')
                    }
                    className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                  >
                    <span className="font-medium text-text-primary shrink-0">{agent.name}</span>
                    <span className={`shrink-0 ${meta.textColor}`}>{meta.label}</span>
                    <span className="text-text-tertiary font-mono-tabular truncate">
                      {agent.tasksCompletedToday}次
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRunAiAgentCycle(agent.id)}
                    aria-label={`触发 ${agent.name} 巡检`}
                    className="inline-flex items-center gap-1 text-text-tertiary hover:text-accent-600 cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>巡检</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-2.5 border-t border-separator-border flex items-center justify-between text-[11px] text-text-tertiary">
          <span className="font-mono-tabular">{knowledgeLayers.length} 层知识塔</span>
          <button
            type="button"
            onClick={() => onNavigateView('help')}
            className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="w-3 h-3" />
            <span>MCP 手册</span>
          </button>
        </div>
      </section>
            );
          }

          return (
            <section
              key={colKey}
              data-matrix-col={colKey}
              className={`bg-background-primary-default border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                autoOrganized && colIndex === 0 && (matrixScores?.[colKey] ?? 0) > 0
                  ? 'border-border-error-default/70'
                  : 'border-border-button-default'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-separator-border">
                  <h2 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
                    <FolderGit2 className="w-4 h-4 text-status-purple-text shrink-0" />
                    <span>Issue 与调度流水</span>
                    {renderPriorityBadge(colKey, colIndex)}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigateView('issue')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>代码仓</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                {/* Blocked Tasks Priority Section (surfaced at very top when autoOrganized or blocked tasks exist) */}
                {autoOrganized && bottleneckTasks.length > 0 && (
                  <div className="mt-3 space-y-1.5 pb-2.5 border-b border-separator-border">
                    <div className="flex items-center justify-between text-[11px] text-text-error-primary font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>阻塞任务置顶 ({bottleneckTasks.length})</span>
                      </span>
                    </div>
                    {bottleneckTasks.slice(0, 2).map((task) => {
                      const assignee = memberMap.get(task.assigneeId);
                      return (
                        <div
                          key={task.id}
                          className="p-2 rounded-lg border border-border-error-default/40 bg-background-tertiary-error/24 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-text-primary truncate">
                              {task.title}
                            </div>
                            <div className="text-text-destructive truncate font-mono-tabular">
                              {assignee?.name ?? task.assigneeId} · {task.hours}h
                              {task.blockerNote ? ` · ${task.blockerNote}` : ''}
                            </div>
                          </div>
                          {onOpenDispatch && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenDispatch({
                                  taskId: task.id,
                                  reason: task.blockerNote ?? '阻塞任务优先调度分担',
                                })
                              }
                              className="px-2 py-1 font-medium text-text-white bg-text-error-primary hover:bg-text-destructive rounded cursor-pointer whitespace-nowrap shrink-0"
                            >
                              调度
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 space-y-1.5">
                  {activeIssues.map((iss) => (
                    <button
                      key={iss.id}
                      type="button"
                      onClick={() => onNavigateView('issue')}
                      onContextMenu={(e) =>
                        onOpenContextMenu(e, {
                          title: iss.title,
                          subtitle: `${iss.code} · ${iss.targetModule} · ${iss.featureBranch}`,
                          actions: [
                            {
                              id: 'open-issue',
                              label: '打开 Issue 与 PR 评审',
                              tone: 'primary',
                              onSelect: () => onNavigateView('issue'),
                            },
                          ],
                        })
                      }
                      className="w-full text-left p-2 rounded-lg border border-border-button-default/80 hover:border-border-button-hover hover:bg-background-secondary-default/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                        <span className="text-text-tertiary">
                          {iss.code}
                          {iss.priority === '高' && (
                            <span className="ml-1.5 text-text-error-primary font-semibold">高优</span>
                          )}
                        </span>
                        <span
                          className={`font-medium ${
                            iss.status === 'merged'
                              ? 'text-state-success-text'
                              : iss.status === 'pr_submitted'
                              ? 'text-accent-600'
                              : 'text-status-yellow-text'
                          }`}
                        >
                          {iss.prNumber
                            ? `PR #${iss.prNumber}`
                            : iss.status === 'reviewing'
                            ? '评审中'
                            : '待提交'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-text-primary truncate">
                        {iss.title}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Recent Cross-Zone Dispatches */}
                <div className="mt-3 pt-2.5 border-t border-separator-border space-y-1.5">
                  {recentDispatches.length === 0 ? (
                    <div className="text-[11px] text-text-tertiary py-2">暂无近期跨区调度</div>
                  ) : (
                    recentDispatches.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-text-secondary px-1"
                      >
                        <span className="truncate">
                          {log.fromMemberName} → {log.toMemberName} · {log.taskTitle}
                        </span>
                        <span className="font-mono-tabular text-text-primary font-medium shrink-0">
                          {log.hoursMoved}h
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-separator-border flex items-center justify-between text-[11px] text-text-tertiary font-mono-tabular">
                <span>
                  待合入 {issues.filter((i) => i.status !== 'merged' && i.status !== 'closed').length}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateView('projects')}
                  className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3 h-3" />
                  <span>项目矩阵</span>
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
});
