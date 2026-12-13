import React, { useState } from 'react';
import { Compass, Search } from 'lucide-react';
import type { FdeProject, FdeTask, HealthStatus, OpenGlobalContextMenuFn, PerspectiveMode, SelectedEntity, VacantBpSlot } from '../../types/fde';
import { STATUS_META, type MemberMetrics } from '../../utils/fdeMetrics';
import { MoleCharacterSvg } from '../MoleCharacterSvg';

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
