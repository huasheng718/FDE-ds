import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Compass,
  FilePlus2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  AiAgentWorker,
  DailyReportEntry,
  DispatchRecord,
  FdeGroup,
  FdeMember,
  FdeProject,
  FdeTask,
  HealthStatus,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  SelectedEntity,
  VacantBpSlot,
  WorkMode,
} from '../types/fde';
import { AI_AGENT_STATUS_META, MemberMetrics, STATUS_META } from '../utils/fdeMetrics';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { AgentBeeSvg } from './AgentBeeSvg';

interface ProjectsMatrixViewProps {
  projects: FdeProject[];
  tasks: FdeTask[];
  memberMetrics: MemberMetrics[];
  vacantBpSlots: VacantBpSlot[];
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

export function ProjectsMatrixView({
  projects,
  tasks,
  memberMetrics,
  vacantBpSlots,
  onLocateInCockpit,
  onOpenContextMenu,
}: ProjectsMatrixViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | HealthStatus>('all');

  const filtered = projects.filter((p) => {
    const matchesQuery =
      !query.trim() ||
      p.name.includes(query.trim()) ||
      p.client.includes(query.trim()) ||
      p.zoneName.includes(query.trim()) ||
      p.code.toLowerCase().includes(query.trim().toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
        <h2 className="text-base font-semibold text-slate-900">项目矩阵</h2>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="搜索项目"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="项目状态筛选"
          >
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'critical', label: '阻塞瓶颈' },
                { id: 'warning', label: '临期承压' },
                { id: 'nominal', label: '正常推进' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500">
          未找到符合筛选条件的交付项目
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">项目与矿区</th>
                <th className="py-2.5 px-4">状态</th>
                <th className="py-2.5 px-4 text-right">矿脉进度</th>
                <th className="py-2.5 px-4 text-right">本月目标达成</th>
                <th className="py-2.5 px-4 text-right">知识沉淀</th>
                <th className="py-2.5 px-4">作业小鼹鼠</th>
                <th className="py-2.5 px-4">风险摘要</th>
                <th className="py-2.5 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((proj) => {
                const meta = STATUS_META[proj.status];
                const projTasks = tasks.filter((t) => t.projectId === proj.id);
                const memberIds = Array.from(new Set(projTasks.map((t) => t.assigneeId)));
                const memberNames = memberIds
                  .map((id) => memberMetrics.find((m) => m.member.id === id)?.member.name)
                  .filter(Boolean)
                  .join('、');

                return (
                  <tr
                    key={proj.id}
                    data-project-id={proj.id}
                    onContextMenu={(e) => {
                      onOpenContextMenu(e, {
                        subtitle: `${proj.code} · ${proj.zoneName}`,
                        title: proj.name,
                        actions: [
                          {
                            id: 'proj-locate-projects',
                            label: '在 2.5D 项目视角定位',
                            tone: 'primary',
                            onSelect: () =>
                              onLocateInCockpit(
                                { type: 'project', id: proj.id },
                                'projects',
                              ),
                          },
                          {
                            id: 'proj-locate-iso',
                            label: '在 2.5D 等轴视角定位',
                            onSelect: () =>
                              onLocateInCockpit(
                                { type: 'project', id: proj.id },
                                'isometric',
                              ),
                          },
                        ],
                      });
                    }}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{proj.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {proj.zoneName} · {proj.client}
                      </div>
                    </td>
                    <td className={`py-3 px-4 font-medium ${meta.textColor}`}>{meta.label}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                      {proj.progress}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      <span
                        className={`font-semibold ${
                          proj.monthlyGoalPct >= proj.monthlyGoalTarget
                            ? 'text-emerald-700'
                            : 'text-amber-600'
                        }`}
                      >
                        {proj.monthlyGoalPct}%
                      </span>
                      <span className="text-slate-400"> / {proj.monthlyGoalTarget}%</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-cyan-700 font-medium">
                      {proj.knowledgeDocsCount} 篇
                    </td>
                    <td className="py-3 px-4 text-slate-700">{memberNames || '待分配'}</td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                      {proj.blockerSummary ?? '按基线平稳推进'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onLocateInCockpit({ type: 'project', id: proj.id }, 'projects')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>驾驶舱定位</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Vacant BP Positions Roster */}
      <div className="border-t border-slate-200 bg-amber-50/35 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-semibold text-slate-900">
            BP 待补位 ({vacantBpSlots.filter((s) => !s.coveredByMemberId).length} / {vacantBpSlots.length})
          </h3>
          <button
            type="button"
            onClick={() => onLocateInCockpit({ type: 'vacant-bp' }, 'isometric')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-100/80 hover:bg-amber-200/70 rounded-md cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>定位待补矿坑</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {vacantBpSlots.map((slot) => {
            const coverMember = memberMetrics.find((m) => m.member.id === slot.coveredByMemberId);
            return (
              <div
                key={slot.id}
                data-vacant-slot-id={slot.id}
                onContextMenu={(e) => {
                  onOpenContextMenu(e, {
                    subtitle: 'BP 待补位矿坑',
                    title: slot.department,
                    actions: [
                      {
                        id: 'bp-locate',
                        label: '在 2.5D 驾驶舱定位待补矿坑',
                        tone: 'primary',
                        onSelect: () =>
                          onLocateInCockpit(
                            { type: 'vacant-bp', slotId: slot.id },
                            'isometric',
                          ),
                      },
                    ],
                  });
                }}
                className="px-3 py-2 rounded-lg bg-white border border-amber-200/80 text-xs flex items-center justify-between gap-2 cursor-context-menu"
              >
                <span className="font-medium text-slate-800 truncate">{slot.department}</span>
                <span
                  className={`font-mono-tabular text-[11px] shrink-0 ${
                    coverMember ? 'text-emerald-700 font-medium' : 'text-amber-700'
                  }`}
                >
                  {coverMember ? `${coverMember.member.name} 兼管` : '待定'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface WorkloadMatrixViewProps {
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenDispatch: (opts?: { taskId?: string; reason?: string }) => void;
  onRunAiAgentCycle: (agentId: string) => void;
  onToggleAiAgentStatus: (agentId: string) => void;
}

export function WorkloadMatrixView({
  memberMetrics,
  aiAgents,
  projects,
  onLocateInCockpit,
  onOpenDispatch,
  onRunAiAgentCycle,
  onToggleAiAgentStatus,
}: WorkloadMatrixViewProps) {
  const [workerKind, setWorkerKind] = useState<'all' | 'human' | 'agent'>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | FdeGroup>('all');
  const [modeFilter, setModeFilter] = useState<'all' | WorkMode>('all');

  const filtered = memberMetrics.filter(
    (m) =>
      (groupFilter === 'all' || m.member.teamGroup === groupFilter) &&
      (modeFilter === 'all' || m.member.mode === modeFilter),
  );

  const showAgents = workerKind !== 'human';
  const showHumans = workerKind !== 'agent';

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">成员负荷</h2>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="人员类型筛选"
          >
            {(
              [
                { id: 'all', label: '全部成员' },
                { id: 'human', label: '人类 FDE' },
                { id: 'agent', label: 'AI Agent' },
              ] as const
            ).map((kind) => (
              <button
                key={kind.id}
                type="button"
                role="tab"
                aria-selected={workerKind === kind.id}
                onClick={() => setWorkerKind(kind.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workerKind === kind.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {kind.label}
              </button>
            ))}
          </div>

          {showHumans && (
            <>
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="tablist"
                aria-label="分组筛选"
              >
                {(['all', '业务 BP 组', 'AI 项目组'] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    role="tab"
                    aria-selected={groupFilter === grp}
                    onClick={() => setGroupFilter(grp)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      groupFilter === grp
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {grp === 'all' ? '全部分组' : grp}
                  </button>
                ))}
              </div>

              <div
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="tablist"
                aria-label="作业模式筛选"
              >
                {(['all', '现场驻场', '远程联调', '机动支持'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={modeFilter === mode}
                    onClick={() => setModeFilter(mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      modeFilter === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'all' ? '全部状态' : mode}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {showAgents && (
        <section className="space-y-3" aria-label="AI Agent 员工工作状态">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-semibold text-slate-700">AI Agent 员工</h3>
            <span className="text-xs font-mono-tabular text-slate-500">
              {aiAgents.filter((a) => a.status !== 'paused').length} / {aiAgents.length} 运行中
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {aiAgents.map((agent) => {
              const statusMeta = AI_AGENT_STATUS_META[agent.status];
              const isPaused = agent.status === 'paused';
              return (
                <div
                  key={agent.id}
                  data-entity-type="agent"
                  data-entity-id={agent.id}
                  data-status={agent.status}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="bg-slate-100 rounded-lg p-1 border border-slate-200 shrink-0">
                          <AgentBeeSvg
                            variant={agent.variant}
                            status={agent.status}
                            size={40}
                            animated={false}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {agent.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {agent.role}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular shrink-0">
                        <div className={`text-xs font-semibold ${statusMeta.textColor}`}>
                          {statusMeta.label}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {agent.lastSyncTime}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2 font-mono-tabular">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {agent.tasksCompletedToday}
                        </div>
                        <div className="text-[10px] text-slate-500">今日处理</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {agent.pendingQueue}
                        </div>
                        <div className="text-[10px] text-slate-500">队列</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-cyan-700">
                          {agent.avgLatencySec}s
                        </div>
                        <div className="text-[10px] text-slate-500">耗时</div>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-slate-700 leading-relaxed">
                      {agent.currentJob}
                    </p>
                    {agent.recentOutputs[0] && (
                      <p className="mt-1.5 text-[11px] text-slate-500 truncate">
                        {agent.recentOutputs[0]}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRunAiAgentCycle(agent.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>巡检</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleAiAgentStatus(agent.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                      >
                        {isPaused ? (
                          <>
                            <Play className="w-3 h-3 text-emerald-600" />
                            <span>恢复</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>暂停</span>
                          </>
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onLocateInCockpit({ type: 'agent', id: agent.id }, 'workload')
                      }
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>驾驶舱定位</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showHumans && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((mm) => {
            const { member, assignedHours, loadPct, freeHours, tasks, status } = mm;
            const isOver = loadPct > 100;
            return (
              <div
                key={member.id}
                data-entity-type="member"
                data-entity-id={member.id}
                data-status={status}
                data-load-pct={loadPct}
                className={`bg-white border rounded-xl p-4 flex flex-col justify-between ${
                  isOver ? 'border-red-300' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="bg-stone-100 rounded-lg p-1 border border-stone-200 shrink-0">
                        <MoleCharacterSvg
                          variant={member.moleVariant}
                          status={status}
                          size={42}
                        />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{member.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {member.role} · {member.knowledgeContributed} 篇
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div
                        className={`text-sm font-bold ${
                          isOver
                            ? 'text-red-600'
                            : loadPct >= 88
                            ? 'text-amber-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {loadPct}%
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {assignedHours}h / {member.capacityHours}h
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {tasks.map((task) => {
                      const proj = projects.find((p) => p.id === task.projectId);
                      return (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-slate-50"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-800 truncate">{task.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {proj?.zoneName} · {proj?.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-slate-700 font-medium">
                              {task.hours}h
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenDispatch({
                                  taskId: task.id,
                                  reason: `跨区调整 ${member.name} 负荷 (${loadPct}%)`,
                                })
                              }
                              aria-label={`调度任务 ${task.title}`}
                              className="p-1 text-blue-600 hover:bg-blue-100/70 rounded cursor-pointer"
                              title="跨区转派此任务"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-mono-tabular text-slate-500">
                    {isOver
                      ? `超载 +${assignedHours - member.capacityHours}h`
                      : `机动余量 ${freeHours}h`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onLocateInCockpit({ type: 'member', id: member.id }, 'workload')
                    }
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>驾驶舱定位</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface DailyReportsArchiveViewProps {
  reports: DailyReportEntry[];
  members: FdeMember[];
  projects: FdeProject[];
  onOpenReportModal: () => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
}

export function DailyReportsArchiveView({
  reports,
  members,
  projects,
  onOpenReportModal,
  onLocateInCockpit,
}: DailyReportsArchiveViewProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">日报台账</h2>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>录入日报</span>
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {reports.map((rep) => {
          const member = members.find((m) => m.id === rep.memberId);
          const proj = projects.find((p) => p.id === rep.projectId);
          return (
            <div key={rep.id} className="p-4 hover:bg-slate-50/70 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {member && (
                    <MoleCharacterSvg
                      variant={member.moleVariant}
                      status="nominal"
                      size={30}
                    />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {member?.name} · {proj?.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-tabular">
                      {rep.date} {rep.time} · +{rep.monthlyGoalDelta}%
                    </div>
                  </div>
                </div>
                {proj && (
                  <button
                    type="button"
                    onClick={() =>
                      onLocateInCockpit({ type: 'project', id: proj.id }, 'isometric')
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>驾驶舱定位</span>
                  </button>
                )}
              </div>

              <p className="mt-2 text-xs text-slate-700 leading-relaxed">{rep.summary}</p>

              <div className="mt-2.5 flex flex-wrap gap-4 text-[11px]">
                {rep.risks.length > 0 && (
                  <div className="text-red-600">
                    <span className="font-semibold">风险：</span>
                    {rep.risks.map((r) => r.text).join('；')}
                  </div>
                )}
                {rep.todos.length > 0 && (
                  <div className="text-slate-700">
                    <span className="font-semibold">待办：</span>
                    {rep.todos.map((t) => t.text).join('；')}
                  </div>
                )}
                {rep.knowledgeDocs.length > 0 && (
                  <div className="text-cyan-700">
                    <span className="font-semibold">知识沉淀：</span>
                    {rep.knowledgeDocs.map((k) => k.title).join('、')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface DispatchLogsViewProps {
  logs: DispatchRecord[];
  onRevertDispatch: (recordId: string) => void;
}

export function DispatchLogsView({ logs, onRevertDispatch }: DispatchLogsViewProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">调度记录</h2>
        <span className="text-xs font-mono-tabular text-slate-500">
          {logs.length} 条
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500">暂无资源调度记录</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">时间</th>
                <th className="py-2.5 px-4">调度任务与项目</th>
                <th className="py-2.5 px-4">小鼹鼠流向</th>
                <th className="py-2.5 px-4 text-right">转派工时</th>
                <th className="py-2.5 px-4">调度原因</th>
                <th className="py-2.5 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((rec) => (
                <tr
                  key={rec.id}
                  className={rec.reverted ? 'bg-slate-50/60 text-slate-400' : 'hover:bg-slate-50/80'}
                >
                  <td className="py-3 px-4 font-mono-tabular">{rec.timestamp}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{rec.taskTitle}</div>
                    <div className="text-[11px] text-slate-500">{rec.projectName}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span>{rec.fromMemberName}</span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span className="font-semibold text-slate-900">{rec.toMemberName}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                    {rec.hoursMoved}h
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate">{rec.reason}</td>
                  <td className="py-3 px-4 text-right">
                    {rec.reverted ? (
                      <span className="text-[11px] text-slate-400">已撤销</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRevertDispatch(rec.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>撤销</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
