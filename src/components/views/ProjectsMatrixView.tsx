import React, { useState } from 'react';
import { Compass, Plus, Search } from 'lucide-react';
import type { DailyReportEntry, FdeProject, FdeTask, HealthStatus, MeetingRecord, MemberDossier, OpenGlobalContextMenuFn, PerspectiveMode, RawRequirement, SelectedEntity, VacantBpSlot, WorkGoal } from '../../types/fde';
import { STATUS_META, type MemberMetrics } from '../../utils/fdeMetrics';
import { MoleCharacterSvg } from '../MoleCharacterSvg';
import { ProjectEditorModal } from '../ProjectEditorModal';
import {
  applyProjectDraft,
  buildNewProject,
  canArchiveProject,
  canDeleteProject,
  canDisableProject,
  canEnableProject,
  countProjectReferences,
  describeProjectReferences,
  getProjectLifecycle,
  isProjectEmpty,
  type ProjectDraft,
  type ProjectReferenceCounts,
  type ProjectReferenceSources,
} from '../../app/handlers/projects';

const LIFECYCLE_BADGE = {
  disabled: { label: '已停用', className: 'bg-status-yellow-background text-status-yellow-text' },
  archived: { label: '已归档', className: 'bg-background-tertiary-default text-text-secondary' },
} as const;
const rowActionClass = 'inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed';

interface ProjectsMatrixViewProps {
  projects: FdeProject[];
  tasks: FdeTask[];
  requirements: RawRequirement[];
  workGoals: WorkGoal[];
  dailyReports: DailyReportEntry[];
  meetings: MeetingRecord[];
  memberDossiers: MemberDossier[];
  setProjects: React.Dispatch<React.SetStateAction<FdeProject[]>>;
  notify: (text: string) => void;
  memberMetrics: MemberMetrics[];
  vacantBpSlots: VacantBpSlot[];
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

export function ProjectsMatrixView({
  projects,
  tasks,
  requirements,
  workGoals,
  dailyReports,
  meetings,
  memberDossiers,
  setProjects,
  notify,
  memberMetrics,
  vacantBpSlots,
  onLocateInCockpit,
  onOpenContextMenu,
}: ProjectsMatrixViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | HealthStatus>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<FdeProject | null>(null);
  const referenceSources: ProjectReferenceSources = { tasks, requirements, workGoals, dailyReports, meetings, memberDossiers };

  const openCreateProject = () => {
    setEditingProject(null);
    setEditorOpen(true);
  };
  const openEditProject = (project: FdeProject) => {
    setEditingProject(project);
    setEditorOpen(true);
  };
  const closeProjectEditor = () => {
    setEditorOpen(false);
    setEditingProject(null);
  };
  const saveProject = (draft: ProjectDraft) => {
    if (editingProject) {
      const id = editingProject.id;
      setProjects((prev) => prev.map((p) => (p.id === id ? applyProjectDraft(p, draft) : p)));
      notify(`已更新项目：${draft.name.trim()}`);
    } else {
      setProjects((prev) => [...prev, buildNewProject(draft, prev)]);
      notify(`已新增项目：${draft.name.trim()}`);
    }
    closeProjectEditor();
  };
  const removeProject = (project: FdeProject) => {
    const counts = countProjectReferences(project.id, referenceSources);
    if (!canDeleteProject(counts)) {
      notify(`项目存在关联数据（${describeProjectReferences(counts)}），只能停用`);
      return;
    }
    if (!window.confirm(`确认删除项目「${project.name}」？此操作不可撤销。`)) return;
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    notify(`已删除项目：${project.name}`);
  };
  const disableProject = (project: FdeProject, counts: ProjectReferenceCounts) => {
    if (!canDisableProject(project, counts)) return;
    if (!window.confirm(`项目「${project.name}」存在关联数据（${describeProjectReferences(counts)}），不能删除。确认标记为已停用？`)) return;
    setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, lifecycleStatus: 'disabled' } : p)));
    notify(`已停用项目：${project.name}`);
  };
  const enableProject = (project: FdeProject) => {
    if (!canEnableProject(project)) return;
    setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, lifecycleStatus: 'active' } : p)));
    notify(`已启用项目：${project.name}`);
  };
  const archiveProject = (project: FdeProject) => {
    if (!canArchiveProject(project)) return;
    if (!window.confirm(`项目「${project.name}」已达成 100% 进度，确认归档？归档后不可编辑或停用。`)) return;
    setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, lifecycleStatus: 'archived' } : p)));
    notify(`已归档项目：${project.name}`);
  };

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
    <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border-button-default">
        <h2 className="text-base font-semibold text-text-primary">项目矩阵</h2>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="open-add-project-btn"
            onClick={openCreateProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增项目</span>
          </button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="搜索项目"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索项目..."
              className="pl-8 pr-3 py-1.5 text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
            />
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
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
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-xs text-text-tertiary">
          未找到符合筛选条件的交付项目
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-button-default bg-background-secondary-default/70 text-[11px] font-semibold text-text-tertiary">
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
            <tbody className="divide-y divide-separator-border text-xs">
              {filtered.map((proj) => {
                const meta = STATUS_META[proj.status];
                const projTasks = tasks.filter((t) => t.projectId === proj.id);
                const memberIds = Array.from(new Set(projTasks.map((t) => t.assigneeId)));
                const memberNames = memberIds
                  .map((id) => memberMetrics.find((m) => m.member.id === id)?.member.name)
                  .filter(Boolean)
                  .join('、');
                const lifecycle = getProjectLifecycle(proj);
                const counts = countProjectReferences(proj.id, referenceSources);
                const badge = lifecycle === 'active' ? null : LIFECYCLE_BADGE[lifecycle];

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
                    className="hover:bg-background-secondary-default/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-text-primary">{proj.name}</span>
                        {badge && (
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.className}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-text-tertiary">
                        {proj.zoneName} · {proj.client}
                      </div>
                    </td>
                    <td className={`py-3 px-4 font-medium ${meta.textColor}`}>{meta.label}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-text-primary">
                      {proj.progress}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      <span
                        className={`font-semibold ${
                          proj.monthlyGoalPct >= proj.monthlyGoalTarget
                            ? 'text-state-success-text'
                            : 'text-status-yellow-text'
                        }`}
                      >
                        {proj.monthlyGoalPct}%
                      </span>
                      <span className="text-text-tertiary"> / {proj.monthlyGoalTarget}%</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-status-cyan-text font-medium">
                      {proj.knowledgeDocsCount} 篇
                    </td>
                    <td className="py-3 px-4 text-text-secondary">{memberNames || '待分配'}</td>
                    <td className="py-3 px-4 text-text-secondary max-w-xs truncate">
                      {proj.blockerSummary ?? '按基线平稳推进'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {lifecycle === 'active' && (
                          <button
                            type="button"
                            onClick={() => openEditProject(proj)}
                            className={`${rowActionClass} text-accent-600 hover:bg-accent-50`}
                          >
                            编辑
                          </button>
                        )}
                        {isProjectEmpty(counts) ? (
                          <button
                            type="button"
                            onClick={() => removeProject(proj)}
                            className={`${rowActionClass} text-text-error-primary hover:bg-background-tertiary-error/60`}
                          >
                            删除
                          </button>
                        ) : lifecycle === 'active' ? (
                          <button
                            type="button"
                            onClick={() => disableProject(proj, counts)}
                            className={`${rowActionClass} text-status-yellow-text hover:bg-status-yellow-background/60`}
                          >
                            停用
                          </button>
                        ) : null}
                        {lifecycle === 'active' && (
                          <button
                            type="button"
                            disabled={!canArchiveProject(proj)}
                            title={canArchiveProject(proj) ? undefined : '项目进度达到 100% 后可归档'}
                            onClick={() => archiveProject(proj)}
                            className={`${rowActionClass} text-accent-600 hover:bg-accent-50`}
                          >
                            归档
                          </button>
                        )}
                        {canEnableProject(proj) && (
                          <button
                            type="button"
                            onClick={() => enableProject(proj)}
                            className={`${rowActionClass} text-status-cyan-text hover:bg-status-cyan-background/60`}
                          >
                            启用
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onLocateInCockpit({ type: 'project', id: proj.id }, 'projects')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-accent-600 hover:bg-accent-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>驾驶舱定位</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editorOpen && (
        <ProjectEditorModal
          project={editingProject}
          projects={projects}
          onClose={closeProjectEditor}
          onSave={saveProject}
        />
      )}

      {/* Vacant BP Positions Roster */}
      <div className="border-t border-border-button-default bg-status-yellow-background/10 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-semibold text-text-primary">
            BP 待补位 ({vacantBpSlots.filter((s) => !s.coveredByMemberId).length} / {vacantBpSlots.length})
          </h3>
          <button
            type="button"
            onClick={() => onLocateInCockpit({ type: 'vacant-bp' }, 'isometric')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-status-yellow-text bg-status-yellow-background/40 hover:bg-status-yellow-background/70 rounded-md cursor-pointer"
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
                className="px-3 py-2 rounded-lg bg-background-primary-default border border-status-yellow-background/80 text-xs flex items-center justify-between gap-2 cursor-context-menu"
              >
                <span className="font-medium text-text-primary truncate">{slot.department}</span>
                <span
                  className={`font-mono-tabular text-[11px] shrink-0 ${
                    coverMember ? 'text-state-success-text font-medium' : 'text-status-yellow-text'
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
