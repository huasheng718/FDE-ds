import React, { useState } from 'react';
import { ArrowRightLeft, Compass, Pause, Play, RefreshCw } from 'lucide-react';
import type { AiAgentWorker, FdeGroup, FdeMember, FdeProject, PerspectiveMode, SelectedEntity, WorkMode } from '../../types/fde';
import { AI_AGENT_STATUS_META, STATUS_META, type MemberMetrics } from '../../utils/fdeMetrics';
import { MoleCharacterSvg } from '../MoleCharacterSvg';
import { AgentBeeSvg } from '../AgentBeeSvg';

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
