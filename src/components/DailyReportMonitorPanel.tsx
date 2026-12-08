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
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header & Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900">日报监测</h2>

          <div
            role="tablist"
            aria-label="日报监测分类"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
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
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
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
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 font-mono-tabular cursor-pointer whitespace-nowrap"
            >
              <span>{collectorAgent.name}归集</span>
              <span aria-hidden="true">·</span>
              <span>{collectorAgent.tasksCompletedToday} 次</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenReportModal}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-blue-600" />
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
                    ? 'bg-slate-50 border-slate-200 opacity-65'
                    : rk.severity === 'critical'
                    ? 'bg-red-50/50 border-red-200'
                    : 'bg-amber-50/45 border-amber-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>{rk.project?.name}</span>
                    <span
                      className={`font-medium ${
                        rk.resolved
                          ? 'text-emerald-700'
                          : rk.severity === 'critical'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {rk.resolved ? '已化解' : rk.severity === 'critical' ? '高危' : '预警'}
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-xs font-medium leading-relaxed ${
                      rk.resolved ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {rk.text}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-mono-tabular">
                    {rk.authorName} · {rk.time}
                  </span>
                  <div className="flex items-center gap-2">
                    {rk.project && (
                      <button
                        type="button"
                        onClick={() =>
                          onLocateInCockpit({ type: 'project', id: rk.project!.id }, 'blueprint')
                        }
                        className="flex items-center gap-1 text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <Compass className="w-3 h-3" />
                        <span>定位</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleRiskResolved(rk.reportId, rk.id)}
                      className="font-medium text-slate-700 hover:text-emerald-700 underline cursor-pointer"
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
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50/70 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleTodo(td.reportId, td.id)}
                  className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                >
                  {td.done ? (
                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-medium ${
                        td.done ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {td.text}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {td.project?.name} · {td.authorName}
                    </div>
                  </div>
                </button>
                <span
                  className={`text-[11px] font-medium shrink-0 ${
                    td.priority === '高'
                      ? 'text-red-600'
                      : td.priority === '中'
                      ? 'text-amber-600'
                      : 'text-slate-500'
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
                  className="text-left p-3 rounded-lg border border-slate-200 hover:border-slate-400 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 truncate">{proj.name}</span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        gap >= 0 ? 'text-emerald-700' : 'text-amber-600'
                      }`}
                    >
                      {proj.monthlyGoalPct}% / {proj.monthlyGoalTarget}%
                    </span>
                  </div>
                  <div className="relative mt-2.5 h-2 w-full bg-slate-100 rounded-sm">
                    <div
                      className={`h-full rounded-sm ${
                        gap >= 0 ? 'bg-emerald-600' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, proj.monthlyGoalPct)}%` }}
                    />
                    <div
                      className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-slate-800"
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
                className="p-3 rounded-lg border border-cyan-200/80 bg-cyan-50/35 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-cyan-800">{kn.docType}</span>
                    <span className="font-mono-tabular text-slate-500">{kn.date}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
                    {kn.title}
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-cyan-200/60 flex items-center justify-between text-[11px] text-slate-600">
                  <span>{kn.authorName}</span>
                  <button
                    type="button"
                    onClick={() =>
                      kn.project &&
                      onLocateInCockpit({ type: 'project', id: kn.project.id }, 'isometric')
                    }
                    className="text-cyan-700 hover:text-cyan-900 font-medium cursor-pointer"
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
