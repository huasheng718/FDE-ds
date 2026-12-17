import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  Compass,
  FilePlus2,
  Square,
  Target,
} from 'lucide-react';
import {
  AiAgentWorker,
  DailyReportEntry,
  FdeMember,
  FdeProject,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  SelectedEntity,
} from '../types/fde';

interface DailyReportMonitorPanelProps {
  reports: DailyReportEntry[];
  projects: FdeProject[];
  members: FdeMember[];
  aiAgents?: AiAgentWorker[];
  collectorAgent?: AiAgentWorker;
  onToggleTodo: (reportId: string, todoId: string) => void;
  onToggleRiskResolved: (reportId: string, riskId: string) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenReportModal: () => void;
  onOpenContextMenu?: OpenGlobalContextMenuFn;
}

type MonitorTab = 'risks' | 'todos' | 'goals' | 'knowledge';

export const DailyReportMonitorPanel = React.memo(function DailyReportMonitorPanel({
  reports,
  projects,
  members,
  aiAgents = [],
  collectorAgent,
  onToggleTodo,
  onToggleRiskResolved,
  onLocateInCockpit,
  onOpenReportModal,
  onOpenContextMenu,
}: DailyReportMonitorPanelProps) {
  const [activeTab, setActiveTab] = useState<MonitorTab>('risks');

  const { allRisks, allTodos, allKnowledge, openRiskCount, openTodoCount, avgGoalPct } =
    useMemo(() => {
      const memberMap = new Map(members.map((m) => [m.id, m]));
      const agentMap = new Map(aiAgents.map((a) => [a.id, a]));
      const projectMap = new Map(projects.map((p) => [p.id, p]));
      const resolveAuthorName = (r: DailyReportEntry) =>
        r.authorType === 'agent' || agentMap.has(r.memberId)
          ? `${agentMap.get(r.memberId)?.name ?? 'AI Agent'} (AI)`
          : memberMap.get(r.memberId)?.name ?? '成员';

      const risks = reports.flatMap((r) =>
        r.risks.map((rk) => ({
          ...rk,
          reportId: r.id,
          authorName: resolveAuthorName(r),
          project: projectMap.get(r.projectId),
          time: r.time,
        })),
      );

      const todos = reports.flatMap((r) =>
        r.todos.map((td) => ({
          ...td,
          reportId: r.id,
          authorName: resolveAuthorName(r),
          project: projectMap.get(r.projectId),
        })),
      );

      const knowledge = reports.flatMap((r) =>
        r.knowledgeDocs.map((kn) => ({
          ...kn,
          reportId: r.id,
          date: r.date,
          authorName: resolveAuthorName(r),
          project: projectMap.get(r.projectId),
        })),
      );

      return {
        allRisks: risks,
        allTodos: todos,
        allKnowledge: knowledge,
        openRiskCount: risks.filter((r) => !r.resolved).length,
        openTodoCount: todos.filter((t) => !t.done).length,
        avgGoalPct: Math.round(
          projects.reduce((s, p) => s + p.monthlyGoalPct, 0) / Math.max(1, projects.length),
        ),
      };
    }, [reports, projects, members, aiAgents]);

  return (
    <section className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
      {/* Header & Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border-button-default bg-background-secondary-default/70">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-semibold text-text-primary">日报监测</h2>

          <div
            role="tablist"
            aria-label="日报监测分类"
            className="flex items-center gap-1 p-1 bg-background-secondary-hover/70 rounded-lg"
          >
            {(
              [
                { id: 'risks', icon: AlertTriangle, label: `风险 (${openRiskCount})` },
                { id: 'todos', icon: CheckSquare, label: `待办 (${openTodoCount})` },
                { id: 'goals', icon: Target, label: `目标 (${avgGoalPct}%)` },
                { id: 'knowledge', icon: BookOpen, label: `知识 (${allKnowledge.length})` },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="font-mono-tabular">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {collectorAgent && (
            <button
              type="button"
              onClick={() => onLocateInCockpit({ type: 'agent', id: collectorAgent.id }, 'isometric')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-accent-600 font-mono-tabular cursor-pointer whitespace-nowrap"
            >
              <span>{collectorAgent.name}归集</span>
              <span aria-hidden="true">·</span>
              <span>{collectorAgent.tasksCompletedToday} 次</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenReportModal}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-primary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-accent-600" />
            <span>录入日报</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'risks' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allRisks.map((rk) => (
              <div
                key={rk.id}
                onContextMenu={(e) =>
                  onOpenContextMenu?.(e, {
                    title: rk.text,
                    subtitle: `风险 · ${rk.project?.name ?? '全局'} · ${rk.authorName}`,
                    actions: [
                      {
                        id: 'toggle-risk',
                        label: rk.resolved ? '重新打开风险' : '标记为已化解',
                        tone: 'primary',
                        onSelect: () => onToggleRiskResolved(rk.reportId, rk.id),
                      },
                      ...(rk.project
                        ? [
                            {
                              id: 'locate-project',
                              label: '在 2.5D 驾驶舱定位项目',
                              onSelect: () =>
                                onLocateInCockpit({ type: 'project', id: rk.project!.id }, 'blueprint'),
                            },
                          ]
                        : []),
                      {
                        id: 'new-report',
                        label: '录入新日报',
                        dividerBefore: true,
                        onSelect: onOpenReportModal,
                      },
                    ],
                  })
                }
                className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                  rk.resolved
                    ? 'bg-background-secondary-default border-border-button-default opacity-65'
                    : rk.severity === 'critical'
                    ? 'bg-background-tertiary-error/30 border-border-error-default/50'
                    : 'bg-status-yellow-background/14 border-status-yellow-background'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-text-tertiary">
                    <span>{rk.project?.name}</span>
                    <span
                      className={`font-medium ${
                        rk.resolved
                          ? 'text-state-success-text'
                          : rk.severity === 'critical'
                          ? 'text-text-error-primary'
                          : 'text-status-yellow-text'
                      }`}
                    >
                      {rk.resolved ? '已化解' : rk.severity === 'critical' ? '高危' : '预警'}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-xs font-medium leading-relaxed ${
                      rk.resolved ? 'line-through text-text-tertiary' : 'text-text-primary'
                    }`}
                  >
                    {rk.text}
                  </div>
                </div>

                <div className="pt-2 border-t border-border-button-default/60 flex items-center justify-between text-[11px]">
                  <span className="text-text-tertiary font-mono-tabular">
                    {rk.authorName} · {rk.time}
                  </span>
                  <div className="flex items-center gap-2">
                    {rk.project && (
                      <button
                        type="button"
                        onClick={() =>
                          onLocateInCockpit({ type: 'project', id: rk.project!.id }, 'blueprint')
                        }
                        className="flex items-center gap-1 text-accent-600 hover:text-accent-700 cursor-pointer"
                      >
                        <Compass className="w-3 h-3" />
                        <span>定位</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleRiskResolved(rk.reportId, rk.id)}
                      className="font-medium text-text-secondary hover:text-state-success-text underline cursor-pointer"
                    >
                      {rk.resolved ? '重开' : '已化解'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'todos' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {allTodos.map((td) => (
              <div
                key={td.id}
                onContextMenu={(e) =>
                  onOpenContextMenu?.(e, {
                    title: td.text,
                    subtitle: `待办 · ${td.project?.name ?? '全局'} · ${td.priority}优先`,
                    actions: [
                      {
                        id: 'toggle-todo',
                        label: td.done ? '标记为未完成' : '标记为已完成',
                        tone: 'primary',
                        onSelect: () => onToggleTodo(td.reportId, td.id),
                      },
                      ...(td.project
                        ? [
                            {
                              id: 'locate-project',
                              label: '在驾驶舱定位关联项目',
                              onSelect: () =>
                                onLocateInCockpit({ type: 'project', id: td.project!.id }, 'isometric'),
                            },
                          ]
                        : []),
                    ],
                  })
                }
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-border-button-default hover:bg-background-secondary-default/70 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleTodo(td.reportId, td.id)}
                  className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  {td.done ? (
                    <CheckSquare className="w-4 h-4 text-state-success-text shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-text-tertiary shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-medium ${
                        td.done ? 'line-through text-text-tertiary' : 'text-text-primary'
                      }`}
                    >
                      {td.text}
                    </div>
                    <div className="text-[11px] text-text-tertiary mt-0.5">
                      {td.project?.name} · {td.authorName}
                    </div>
                  </div>
                </button>
                <span
                  className={`text-[11px] font-medium shrink-0 ${
                    td.priority === '高'
                      ? 'text-text-error-primary'
                      : td.priority === '中'
                      ? 'text-status-yellow-text'
                      : 'text-text-tertiary'
                  }`}
                >
                  {td.priority}优先
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'goals' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {projects.map((proj) => {
              const gap = proj.monthlyGoalPct - proj.monthlyGoalTarget;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onLocateInCockpit({ type: 'project', id: proj.id }, 'projects')}
                  onContextMenu={(e) =>
                    onOpenContextMenu?.(e, {
                      title: proj.name,
                      subtitle: `月度目标 · ${proj.monthlyGoalPct}% / ${proj.monthlyGoalTarget}%`,
                      actions: [
                        {
                          id: 'locate-project',
                          label: '在驾驶舱定位项目',
                          tone: 'primary',
                          onSelect: () => onLocateInCockpit({ type: 'project', id: proj.id }, 'projects'),
                        },
                      ],
                    })
                  }
                  className="text-left p-3 rounded-lg border border-border-button-default hover:border-border-button-active transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-text-primary truncate">{proj.name}</span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        gap >= 0 ? 'text-state-success-text' : 'text-status-yellow-text'
                      }`}
                    >
                      {proj.monthlyGoalPct}% / {proj.monthlyGoalTarget}%
                    </span>
                  </div>
                  <div className="relative mt-2.5 h-2 w-full bg-background-tertiary-default rounded-sm">
                    <div
                      className={`h-full rounded-sm ${
                        gap >= 0 ? 'bg-state-success-text' : 'bg-status-yellow-text'
                      }`}
                      style={{ width: `${Math.min(100, proj.monthlyGoalPct)}%` }}
                    />
                    <div
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-text-primary"
                      style={{ left: `${Math.min(99, proj.monthlyGoalTarget)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'knowledge' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {allKnowledge.map((kn) => (
              <div
                key={kn.id}
                onContextMenu={(e) =>
                  onOpenContextMenu?.(e, {
                    title: kn.title,
                    subtitle: `${kn.docType} · ${kn.authorName} · ${kn.date}`,
                    actions: [
                      ...(kn.project
                        ? [
                            {
                              id: 'locate-project',
                              label: '定位关联项目',
                              tone: 'primary' as const,
                              onSelect: () =>
                                onLocateInCockpit({ type: 'project', id: kn.project!.id }, 'isometric'),
                            },
                          ]
                        : []),
                      {
                        id: 'copy-title',
                        label: '复制条目名称',
                        onSelect: () => {
                          if (typeof navigator !== 'undefined' && navigator.clipboard) {
                            void navigator.clipboard.writeText(kn.title);
                          }
                        },
                      },
                    ],
                  })
                }
                className="p-3 rounded-lg border border-status-cyan-background/80 bg-status-cyan-background/14 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-status-cyan-text">{kn.docType}</span>
                    <span className="font-mono-tabular text-text-tertiary">{kn.date}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-text-primary leading-snug">
                    {kn.title}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-status-cyan-background/60 flex items-center justify-between text-[11px] text-text-secondary">
                  <span>{kn.authorName}</span>
                  <button
                    type="button"
                    onClick={() =>
                      kn.project &&
                      onLocateInCockpit({ type: 'project', id: kn.project.id }, 'isometric')
                    }
                    className="text-status-cyan-text hover:text-status-cyan-text font-medium cursor-pointer"
                  >
                    {kn.project?.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
});
