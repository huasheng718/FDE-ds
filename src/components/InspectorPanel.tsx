import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  Plus,
  Play,
  Pause,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  AiAgentWorker,
  DailyReportEntry,
  FdeProject,
  FdeTask,
  KnowledgeLayerId,
  KnowledgeTowerLayer,
  MemberDossier,
  MemberProbationPlan,
  MonthlyPerformanceRecord,
  OkrCanvasNode,
  ProjectIssue,
  RawRequirement,
  SelectedEntity,
  VacantBpSlot,
  WorkbenchView,
} from '../types/fde';
import {
  AI_AGENT_STATUS_META,
  BottleneckAlert,
  MemberMetrics,
  STATUS_META,
  computeWeightedPerformance,
  evaluateKnowledgeLayerMaintenance,
} from '../utils/fdeMetrics';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { AgentBeeSvg } from './AgentBeeSvg';

interface InspectorPanelProps {
  selected: SelectedEntity;
  onSelect: (entity: SelectedEntity) => void;
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  onRunAiAgentCycle: (agentId: string) => void;
  onToggleAiAgentStatus: (agentId: string) => void;
  tasks: FdeTask[];
  dailyReports: DailyReportEntry[];
  vacantBpSlots: VacantBpSlot[];
  onAssignVacantBp: (slotId: string, memberId?: string) => void;
  knowledgeLayers: KnowledgeTowerLayer[];
  onAddKnowledgeTowerItem: (payload: {
    layerId: KnowledgeLayerId;
    title: string;
    authorMemberId: string;
    summary: string;
  }) => void;
  bottlenecks: BottleneckAlert[];
  onOpenDispatch: (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => void;
  onToggleMilestone: (projectId: string, milestoneId: string) => void;
  onResolveProjectBlocker: (projectId: string) => void;
  requirements?: RawRequirement[];
  okrNodes?: OkrCanvasNode[];
  probationPlans?: MemberProbationPlan[];
  dossiers?: MemberDossier[];
  performanceRecords?: MonthlyPerformanceRecord[];
  issues?: ProjectIssue[];
  onNavigateView?: (view: WorkbenchView) => void;
}

export const InspectorPanel = React.memo(function InspectorPanel({
  selected,
  onSelect,
  projects,
  memberMetrics,
  aiAgents,
  onRunAiAgentCycle,
  onToggleAiAgentStatus,
  tasks,
  dailyReports,
  vacantBpSlots,
  onAssignVacantBp,
  knowledgeLayers,
  onAddKnowledgeTowerItem,
  bottlenecks,
  onOpenDispatch,
  onToggleMilestone,
  onResolveProjectBlocker,
  requirements = [],
  okrNodes = [],
  probationPlans = [],
  dossiers = [],
  performanceRecords = [],
  issues = [],
  onNavigateView,
}: InspectorPanelProps) {
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSummary, setNewItemSummary] = useState('');
  const [newItemAuthorId, setNewItemAuthorId] = useState(
    memberMetrics[2]?.member.id ?? memberMetrics[0]?.member.id ?? 'fde-mingan',
  );
  const [showAddForm, setShowAddForm] = useState(false);

  const selectedProject =
    selected?.type === 'project' ? projects.find((p) => p.id === selected.id) : null;
  const selectedMemberMetric =
    selected?.type === 'member' ? memberMetrics.find((m) => m.member.id === selected.id) : null;
  const selectedAgent =
    selected?.type === 'agent' ? aiAgents.find((a) => a.id === selected.id) : null;

  const availableMembers = [...memberMetrics]
    .filter((m) => m.loadPct <= 75)
    .sort((a, b) => a.loadPct - b.loadPct);

  // Knowledge Tower 10-Layer Inspector
  if (selected?.type === 'knowledge-tower') {
    const activeLayer =
      knowledgeLayers.find((l) => l.id === selected.layerId) ?? knowledgeLayers[0];
    const totalTowerItems = knowledgeLayers.reduce((s, l) => s + l.items.length, 0);

    const handleSubmitItem = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newItemTitle.trim() || !activeLayer) return;
      onAddKnowledgeTowerItem({
        layerId: activeLayer.id,
        title: newItemTitle.trim(),
        authorMemberId: newItemAuthorId,
        summary: newItemSummary.trim() || `沉淀至中央知识巨塔第 ${activeLayer.floorNumber} 层（${activeLayer.name}）`,
      });
      setNewItemTitle('');
      setNewItemSummary('');
      setShowAddForm(false);
    };

    return (
      <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-700 shrink-0" />
              <span>
                {activeLayer.floorNumber}F · {activeLayer.name}
              </span>
              <span className="text-xs font-mono-tabular text-cyan-700 font-semibold">
                {activeLayer.items.length} / {totalTowerItems}
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="返回瓶颈总览"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 10-Layer Quick Floor Grid */}
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {knowledgeLayers.map((layer) => {
            const active = layer.id === activeLayer.id;
            const maint = evaluateKnowledgeLayerMaintenance(layer);
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onSelect({ type: 'knowledge-tower', layerId: layer.id })}
                className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-md border text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : maint.needsMaintenance
                    ? maint.isLowStorage && !maint.isHighAccess
                      ? 'bg-amber-50/70 text-slate-800 border-amber-300 hover:border-amber-500'
                      : 'bg-cyan-50/70 text-slate-800 border-cyan-300 hover:border-cyan-500'
                    : 'bg-slate-50/80 text-slate-700 border-slate-200 hover:border-cyan-400'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: layer.accentColor }}
                  />
                  <span
                    className={`font-mono-tabular text-[10px] shrink-0 ${
                      active ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  >
                    {layer.floorNumber}F
                  </span>
                  <span className="truncate font-medium">{layer.name}</span>
                </span>
                <span className="flex items-center gap-1 font-mono-tabular text-[10px] shrink-0">
                  {maint.shortTag && (
                    <span
                      className={
                        active
                          ? 'text-amber-300'
                          : maint.isLowStorage && !maint.isHighAccess
                          ? 'text-amber-700 font-semibold'
                          : 'text-cyan-700 font-semibold'
                      }
                    >
                      {maint.shortTag}
                    </span>
                  )}
                  <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                    {layer.items.length}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Layer Header + Add Button */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-900">{activeLayer.name}</span>
            <span className="text-[11px] font-mono-tabular text-slate-500">
              {activeLayer.items.length}/{activeLayer.minTargetItems} 篇 · {activeLayer.accessFrequency}次/日
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-cyan-700 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>{showAddForm ? '收起' : '新增条目'}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleSubmitItem}
            className="mt-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs"
          >
            <input
              type="text"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder="标题"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:outline-none focus:border-cyan-600"
            />
            <input
              type="text"
              value={newItemSummary}
              onChange={(e) => setNewItemSummary(e.target.value)}
              placeholder="说明（选填）"
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:outline-none focus:border-cyan-600"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={newItemAuthorId}
                onChange={(e) => setNewItemAuthorId(e.target.value)}
                className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded-md"
              >
                {memberMetrics.map((mm) => (
                  <option key={mm.member.id} value={mm.member.id}>
                    贡献人：{mm.member.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3 py-1 text-[11px] font-medium text-white bg-slate-900 hover:bg-cyan-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                入塔沉淀
              </button>
            </div>
          </form>
        )}

        {/* Active Layer Items List */}
        <div className="mt-2.5 flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
          {activeLayer.items.map((item) => {
            const author = memberMetrics.find((m) => m.member.id === item.authorMemberId);
            const srcProject = item.sourceProjectId
              ? projects.find((p) => p.id === item.sourceProjectId)
              : null;
            return (
              <div
                key={item.id}
                className="p-2.5 rounded-lg border border-slate-200/90 bg-slate-50/50 text-xs"
              >
                <div className="font-semibold text-slate-900 leading-snug">
                  {item.title}
                </div>
                <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                  {item.summary}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
                  <span>
                    {author?.member.name ?? '团队协同'}
                    {srcProject ? ` · ${srcProject.name}` : ''}
                  </span>
                  <span>{item.updatedAt}</span>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  // Vacant BP Slots Inspector
  if (selected?.type === 'vacant-bp') {
    const vacantCount = vacantBpSlots.filter((s) => !s.coveredByMemberId).length;
    return (
      <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">
            BP 待补位 ({vacantCount})
          </h3>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="关闭详情"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 space-y-2 flex-1 overflow-y-auto pr-0.5">
          {vacantBpSlots.map((slot) => {
            const isSlotFocused = selected.slotId === slot.id;
            return (
              <div
                key={slot.id}
                className={`p-2.5 rounded-lg border text-xs transition-colors ${
                  isSlotFocused
                    ? 'border-amber-600 bg-amber-50/80 ring-1 ring-amber-500/40'
                    : slot.coveredByMemberId
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-amber-200/80 bg-amber-50/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{slot.department}</span>
                  <span
                    className={`text-[11px] font-medium ${
                      slot.coveredByMemberId ? 'text-emerald-700' : 'text-stone-500'
                    }`}
                  >
                    {slot.coveredByMemberId ? '兼管中' : '停工中'}
                  </span>
                </div>
                <div className="mt-2">
                  <select
                    aria-label={`${slot.department} 临时支援人`}
                    value={slot.coveredByMemberId ?? ''}
                    onChange={(e) =>
                      onAssignVacantBp(slot.id, e.target.value || undefined)
                    }
                    className="w-full px-2 py-1 text-[11px] bg-white border border-slate-300 rounded-md"
                  >
                    <option value="">未指派</option>
                    {memberMetrics.map((mm) => (
                      <option key={mm.member.id} value={mm.member.id}>
                        {mm.member.name} ({mm.loadPct}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    );
  }

  // Project / Mining Zone Detail Inspector
  if (selectedProject) {
    const projectTasks = tasks.filter((t) => t.projectId === selectedProject.id);
    const meta = STATUS_META[selectedProject.status];
    const projectReports = dailyReports.filter((r) => r.projectId === selectedProject.id);
    const projectKnowledge = projectReports.flatMap((r) => r.knowledgeDocs);
    const projectReqs = requirements.filter((r) => r.projectId === selectedProject.id);

    return (
      <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 truncate">
              {selectedProject.name}
            </h3>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              {selectedProject.client}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="返回瓶颈总览"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2.5 border border-slate-100">
          <div>
            <div className="text-base font-bold font-mono-tabular text-slate-900">
              {selectedProject.progress}%
            </div>
            <div className="text-[11px] text-slate-500">矿脉掘进</div>
          </div>
          <div>
            <div
              className={`text-base font-bold font-mono-tabular ${
                selectedProject.monthlyGoalPct >= selectedProject.monthlyGoalTarget
                  ? 'text-emerald-700'
                  : 'text-amber-600'
              }`}
            >
              {selectedProject.monthlyGoalPct}%
            </div>
            <div className="text-[11px] text-slate-500">
              本月目标 ({selectedProject.monthlyGoalTarget}%)
            </div>
          </div>
          <div>
            <div className="text-base font-bold font-mono-tabular text-cyan-700">
              {selectedProject.knowledgeDocsCount} 篇
            </div>
            <div className="text-[11px] text-slate-500">知识沉淀</div>
          </div>
        </div>

        {/* Status & Blocker */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">矿区状态 · 剩余 SLA {selectedProject.slaDaysLeft} 天</span>
            <span className={`font-medium ${meta.textColor}`}>
              {selectedProject.stage} · {meta.label}
            </span>
          </div>

          {selectedProject.blockerSummary && (
            <div className="mt-2.5 p-3 rounded-lg bg-red-50/80 border border-red-200 text-xs text-red-900">
              <div className="flex items-center justify-between gap-2 font-semibold text-red-700">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  矿区风险阻塞
                </span>
                <button
                  type="button"
                  onClick={() => onResolveProjectBlocker(selectedProject.id)}
                  className="text-[11px] font-medium text-red-700 underline hover:text-red-900 cursor-pointer whitespace-nowrap"
                >
                  标记已化解
                </button>
              </div>
              <p className="mt-1 leading-relaxed text-red-800">{selectedProject.blockerSummary}</p>
            </div>
          )}
        </div>

        {/* Milestones */}
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-900 mb-2">关键交付里程碑</div>
          <div className="space-y-1.5">
            {selectedProject.milestones.map((ms) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => onToggleMilestone(selectedProject.id, ms.id)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200/80 hover:bg-slate-50 text-left text-xs transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      ms.done
                        ? 'text-emerald-600'
                        : ms.blocked
                        ? 'text-red-500'
                        : 'text-slate-300'
                    }`}
                  />
                  <span
                    className={`truncate ${
                      ms.done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                    }`}
                  >
                    {ms.title}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                  {ms.dueLabel}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Linked Raw Requirements */}
        {projectReqs.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900 mb-1.5">
              <span>关联需求 ({projectReqs.length})</span>
              {onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView('requirements')}
                  className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  需求池
                </button>
              )}
            </div>
            <div className="space-y-1">
              {projectReqs.slice(0, 3).map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200/80"
                >
                  <span className="truncate text-slate-800">
                    <span className="font-mono-tabular text-slate-400 mr-1">{req.code}</span>
                    {req.title}
                  </span>
                  <span className="shrink-0 font-medium text-blue-700">
                    {req.status === 'planned' ? '已排期' : req.status === 'triaging' ? '拆解中' : '新需求'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Knowledge Docs if any */}
        {projectKnowledge.length > 0 && (
          <div className="mt-3">
            <div className="text-xs font-semibold text-slate-900 mb-1.5 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-cyan-600" />
              <span>日报沉淀知识晶石</span>
            </div>
            <div className="space-y-1">
              {projectKnowledge.map((kn) => (
                <div
                  key={kn.id}
                  className="text-[11px] px-2.5 py-1.5 rounded bg-cyan-50/60 border border-cyan-200/70 text-cyan-950 truncate"
                >
                  {kn.title} · {kn.docType}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Project Tasks & Quick Reassign */}
        <div className="mt-4 flex-1 min-h-0 flex flex-col">
          <div className="text-xs font-semibold text-slate-900 mb-2">
            驻区挖矿成员与任务 ({projectTasks.length})
          </div>
          <div className="space-y-2 overflow-y-auto pr-0.5">
            {projectTasks.map((task) => {
              const owner = memberMetrics.find((m) => m.member.id === task.assigneeId);
              return (
                <div
                  key={task.id}
                  className="p-2.5 rounded-lg border border-slate-200/90 bg-slate-50/50 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-900 leading-snug">{task.title}</span>
                    <span className="font-mono-tabular text-slate-600 shrink-0">{task.hours}h</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        owner && onSelect({ type: 'member', id: owner.member.id })
                      }
                      className="text-[11px] text-slate-600 hover:text-blue-600 cursor-pointer"
                    >
                      <span className="font-medium text-slate-900">{owner?.member.name}</span>
                      <span className="font-mono-tabular text-slate-400 ml-1">
                        ({owner?.loadPct}%)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDispatch({
                          taskId: task.id,
                          reason: `跨区增援 ${selectedProject.name}`,
                        })
                      }
                      className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>跨区调度</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    );
  }

  // Member / Mining Mole Detail Inspector
  if (selectedMemberMetric) {
    const { member, assignedHours, loadPct, freeHours, status, tasks: mTasks } =
      selectedMemberMetric;
    const meta = STATUS_META[status];
    const memberReports = dailyReports.filter((r) => r.memberId === member.id);
    const memberTodos = memberReports.flatMap((r) => r.todos);
    const dossier = dossiers.find((d) => d.memberId === member.id);
    const crystalCount =
      dossier?.crystalRecords?.reduce((s, c) => s + c.crystals, 0) ??
      member.knowledgeContributed;
    const memberOkrs = okrNodes.filter(
      (n) => n.level === 'personal' && n.ownerMemberId === member.id,
    );
    const probationPlan = probationPlans.find(
      (p) => p.memberId === member.id && p.enabled,
    );
    const latestPerfRecord = performanceRecords
      .filter((r) => r.memberId === member.id)
      .sort((a, b) => b.month.localeCompare(a.month))[0];
    const latestPerfCalc = latestPerfRecord
      ? computeWeightedPerformance(latestPerfRecord)
      : null;

    return (
      <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 bg-stone-100 rounded-lg p-1 border border-stone-200">
              <MoleCharacterSvg variant={member.moleVariant} status={status} size={44} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <span>{member.name}</span>
                <span className={`text-xs font-mono-tabular font-semibold ${meta.textColor}`}>
                  {loadPct}%
                </span>
              </h3>
              <div className="text-xs text-slate-500 truncate mt-0.5">
                {member.role} · {member.mode}
                {dossier ? ` · ${dossier.currentRank.split('·')[0].trim()}` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="关闭详情"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cross-Module Member Snapshot: Crystals / OKR / Performance */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2 border border-slate-100 font-mono-tabular">
          <div>
            <div className="text-sm font-bold text-cyan-700">{crystalCount}</div>
            <div className="text-[11px] text-slate-500">累计晶石</div>
          </div>
          <div>
            <div className="text-sm font-bold text-blue-600">
              {memberOkrs.length > 0 ? `${memberOkrs[0].progressPct}%` : '--'}
            </div>
            <div className="text-[11px] text-slate-500">
              {probationPlan ? probationPlan.stageLabel : '个人 OKR'}
            </div>
          </div>
          <div>
            <div className={`text-sm font-bold ${latestPerfCalc?.gradeColor ?? 'text-slate-700'}`}>
              {latestPerfCalc ? `${latestPerfCalc.weightedTotal} (${latestPerfCalc.grade})` : '--'}
            </div>
            <div className="text-[11px] text-slate-500">月度绩效</div>
          </div>
        </div>

        {/* Capacity Summary */}
        <div className="mt-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">本周工时</span>
            <span className="font-mono-tabular font-semibold text-slate-900">
              {assignedHours}h / {member.capacityHours}h
            </span>
          </div>
          <div className="mt-2 h-2 w-full bg-slate-200 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                loadPct > 100
                  ? 'bg-red-600'
                  : loadPct >= 88
                  ? 'bg-amber-500'
                  : 'bg-emerald-600'
              }`}
              style={{ width: `${Math.min(100, loadPct)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
            <span>
              {loadPct > 100
                ? `超载 +${assignedHours - member.capacityHours}h`
                : `余量 ${freeHours}h`}
            </span>
            <span>{mTasks.length} 项任务</span>
          </div>
        </div>

        {/* Daily Report Todos from this Mole */}
        {memberTodos.length > 0 && (
          <div className="mt-3">
            <div className="text-xs font-semibold text-slate-900 mb-1.5">
              今日日报待办抽取 ({memberTodos.filter((t) => !t.done).length} 未完)
            </div>
            <div className="space-y-1">
              {memberTodos.slice(0, 3).map((td) => (
                <div
                  key={td.id}
                  className={`text-[11px] px-2.5 py-1.5 rounded border border-slate-200/80 ${
                    td.done ? 'text-slate-400 line-through bg-slate-50' : 'text-slate-700 bg-white'
                  }`}
                >
                  {td.text}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Member Tasks */}
        <div className="mt-4 flex-1 min-h-0 flex flex-col">
          <div className="text-xs font-semibold text-slate-900 mb-2">当前作业矿箱队列</div>
          <div className="space-y-2 overflow-y-auto pr-0.5">
            {mTasks.map((task) => {
              const proj = projects.find((p) => p.id === task.projectId);
              return (
                <div
                  key={task.id}
                  className={`p-2.5 rounded-lg border text-xs ${
                    task.isBottleneck
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-900 leading-snug">{task.title}</span>
                    <span className="font-mono-tabular font-semibold text-slate-700 shrink-0">
                      {task.hours}h
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => proj && onSelect({ type: 'project', id: proj.id })}
                      className="hover:text-blue-600 truncate cursor-pointer"
                    >
                      {proj?.zoneName} · {proj?.name}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDispatch({
                          taskId: task.id,
                          toMemberId: availableMembers[0]?.member.id,
                          reason:
                            loadPct > 100
                              ? `跨区支援分流 ${member.name} 超载矿箱 (${loadPct}%)`
                              : `跨区均衡小鼹鼠负荷`,
                        })
                      }
                      className="flex items-center gap-1 px-2 py-1 font-medium text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>跨区转派</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {onNavigateView && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigateView('members')}
              className="py-1.5 px-2 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer whitespace-nowrap"
            >
              一人一档
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('goals')}
              className="py-1.5 px-2 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer whitespace-nowrap"
            >
              OKR 拆解
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('performance')}
              className="py-1.5 px-2 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer whitespace-nowrap"
            >
              月度绩效
            </button>
          </div>
        )}
      </aside>
    );
  }

  // AI Agent Worker Detail Inspector
  if (selectedAgent) {
    const statusMeta = AI_AGENT_STATUS_META[selectedAgent.status];
    const isPaused = selectedAgent.status === 'paused';
    const openRisksCount = dailyReports
      .flatMap((r) => r.risks)
      .filter((rk) => !rk.resolved).length;
    const openTodosCount = dailyReports
      .flatMap((r) => r.todos)
      .filter((td) => !td.done).length;
    const totalTowerItems = knowledgeLayers.reduce((s, l) => s + l.items.length, 0);
    const maintLayerCount = knowledgeLayers.filter(
      (l) => evaluateKnowledgeLayerMaintenance(l).needsMaintenance,
    ).length;
    const alertProjectsCount = projects.filter(
      (p) => p.status === 'critical' || p.status === 'warning',
    ).length;
    const overloadedCount = memberMetrics.filter((m) => m.loadPct > 100).length;
    const totalFreeHours = memberMetrics.reduce((s, m) => s + m.freeHours, 0);

    const liveWorkLine =
      selectedAgent.domain === 'reports'
        ? `已归集日报 ${dailyReports.length} 份 · 待解风险 ${openRisksCount} · 待办 ${openTodosCount}`
        : selectedAgent.domain === 'knowledge'
        ? `知识塔总计 ${totalTowerItems} 篇 · 重点维护层 ${maintLayerCount} 层`
        : selectedAgent.domain === 'projects'
        ? `盯防矿区 ${projects.length} 座 · 异常/临期 ${alertProjectsCount} 座`
        : `超载成员 ${overloadedCount} 人 · 可用余量 ${totalFreeHours}h`;

    return (
      <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 bg-slate-100 rounded-lg p-1 border border-slate-200">
              <AgentBeeSvg
                variant={selectedAgent.variant}
                status={selectedAgent.status}
                size={44}
                animated={false}
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <span>{selectedAgent.name}</span>
                <span className={`text-xs font-medium ${statusMeta.textColor}`}>
                  {statusMeta.label}
                </span>
              </h3>
              <div className="text-xs text-slate-500 truncate mt-0.5 font-mono-tabular">
                {selectedAgent.role} · {selectedAgent.code}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            aria-label="关闭详情"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Agent Metrics */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2.5 border border-slate-100 font-mono-tabular">
          <div>
            <div className="text-base font-bold text-slate-900">
              {selectedAgent.tasksCompletedToday}
            </div>
            <div className="text-[11px] text-slate-500">今日处理</div>
          </div>
          <div>
            <div className="text-base font-bold text-slate-900">
              {selectedAgent.pendingQueue}
            </div>
            <div className="text-[11px] text-slate-500">待处理队列</div>
          </div>
          <div>
            <div className="text-base font-bold text-cyan-700">
              {selectedAgent.avgLatencySec}s
            </div>
            <div className="text-[11px] text-slate-500">均值耗时</div>
          </div>
        </div>

        {/* Live Duty & Sync */}
        <div className="mt-3 p-3 rounded-lg border border-slate-200/80 bg-slate-50/50 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
            <span>最近同步 {selectedAgent.lastSyncTime}</span>
            <span>准确率 {selectedAgent.efficiencyPct}%</span>
          </div>
          <div className="font-medium text-slate-900 leading-relaxed">
            {selectedAgent.currentJob}
          </div>
          <div className="text-[11px] font-mono-tabular text-slate-600">
            {liveWorkLine}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onRunAiAgentCycle(selectedAgent.id)}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>立即巡检一次</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleAiAgentStatus(selectedAgent.id)}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-600" />
                <span>恢复运行</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-slate-600" />
                <span>暂停</span>
              </>
            )}
          </button>
        </div>

        {/* Latest AI Agent Daily Report */}
        {(() => {
          const agentReports = dailyReports.filter((r) => r.memberId === selectedAgent.id);
          const latestReport = agentReports[0];
          if (!latestReport) return null;
          return (
            <div className="mt-3 p-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/40 text-xs space-y-1">
              <div className="flex items-center justify-between text-[11px] text-indigo-800 font-mono-tabular">
                <span className="font-semibold">最新述职日报 ({agentReports.length} 份)</span>
                <span>
                  {latestReport.date} {latestReport.time}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed line-clamp-2">
                {latestReport.summary}
              </p>
            </div>
          );
        })()}

        {/* Recent Outputs */}
        <div className="mt-4 flex-1 min-h-0 flex flex-col">
          <div className="text-xs font-semibold text-slate-900 mb-2">
            近期执行产出 ({selectedAgent.recentOutputs.length})
          </div>
          <div className="space-y-1.5 overflow-y-auto pr-0.5">
            {selectedAgent.recentOutputs.map((output, idx) => (
              <div
                key={`${selectedAgent.id}-out-${idx}`}
                className="p-2.5 rounded-lg border border-slate-200/80 bg-white text-xs text-slate-700 leading-relaxed"
              >
                {output}
              </div>
            ))}
          </div>
        </div>

        {/* Linked Targets */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-900 mb-1.5">协同关联对象</div>
          <div className="flex flex-wrap gap-1.5">
            {selectedAgent.linkedEntityType === 'knowledge-tower'
              ? selectedAgent.linkedEntityIds.map((layerId) => {
                  const layer = knowledgeLayers.find((l) => l.id === layerId);
                  if (!layer) return null;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() =>
                        onSelect({ type: 'knowledge-tower', layerId: layer.id })
                      }
                      className="px-2 py-1 text-[11px] font-medium text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-md cursor-pointer"
                    >
                      {layer.floorNumber}F {layer.name}
                    </button>
                  );
                })
              : selectedAgent.linkedEntityType === 'project'
              ? selectedAgent.linkedEntityIds.map((projId) => {
                  const proj = projects.find((p) => p.id === projId);
                  if (!proj) return null;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => onSelect({ type: 'project', id: proj.id })}
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                    >
                      {proj.name}
                    </button>
                  );
                })
              : selectedAgent.linkedEntityIds.map((memberId) => {
                  const mm = memberMetrics.find((m) => m.member.id === memberId);
                  if (!mm) return null;
                  return (
                    <button
                      key={mm.member.id}
                      type="button"
                      onClick={() => onSelect({ type: 'member', id: mm.member.id })}
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                    >
                      {mm.member.name} ({mm.loadPct}%)
                    </button>
                  );
                })}
          </div>
        </div>
      </aside>
    );
  }

  // Default Overview: Bottleneck Radar + Available Moles + AI Agents
  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-900">瓶颈与调度</h3>
        <span className="text-xs font-mono-tabular font-semibold text-red-600">
          {bottlenecks.filter((b) => b.severity === 'critical').length} 高危
        </span>
      </div>

      <div className="mt-3 space-y-2.5 flex-1 overflow-y-auto pr-0.5">
        {bottlenecks.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-2" />
            <div className="font-medium text-slate-800">各矿区运行均衡</div>
            <div className="mt-1">暂无超载小鼹鼠或矿道塌方阻塞</div>
          </div>
        ) : (
          bottlenecks.map((alert) => {
            const isCritical = alert.severity === 'critical';
            return (
              <div
                key={alert.id}
                className={`p-3 rounded-lg border transition-colors ${
                  isCritical
                    ? 'border-red-200 bg-red-50/45'
                    : 'border-amber-200 bg-amber-50/40'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      isCritical ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {alert.title}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                    {alert.detail}
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={() =>
                      onSelect({ type: alert.entityType, id: alert.entityId })
                    }
                    className="flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-blue-600 cursor-pointer whitespace-nowrap"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>矿场定位</span>
                  </button>

                  {alert.suggestedTask && alert.suggestedTargetMember && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDispatch({
                          taskId: alert.suggestedTask!.id,
                          toMemberId: alert.suggestedTargetMember!.member.id,
                          reason: `${alert.title} — 跨区调度 ${alert.suggestedTargetMember!.member.name} 支援`,
                        })
                      }
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ArrowRightLeft className="w-3 h-3" />
                      <span>
                        派 {alert.suggestedTargetMember.member.name} 支援
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Spare Pool */}
      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-slate-900 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            可支援成员
          </span>
          <span className="text-[11px] text-slate-500 font-mono-tabular">
            {availableMembers.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {availableMembers.slice(0, 3).map((mm) => (
            <button
              key={mm.member.id}
              type="button"
              onClick={() => onSelect({ type: 'member', id: mm.member.id })}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 text-slate-800 font-medium">
                <MoleCharacterSvg
                  variant={mm.member.moleVariant}
                  status={mm.status}
                  size={24}
                  animated={false}
                />
                <span>{mm.member.name}</span>
              </span>
              <span className="font-mono-tabular text-emerald-700 font-medium">
                +{mm.freeHours}h ({mm.loadPct}%)
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* AI Agent Team */}
      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-semibold text-slate-900">AI Agent 协同</span>
          <span className="text-[11px] text-slate-500 font-mono-tabular">
            {aiAgents.filter((a) => a.status !== 'paused').length} / {aiAgents.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {aiAgents.map((agent) => {
            const statusMeta = AI_AGENT_STATUS_META[agent.status];
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => onSelect({ type: 'agent', id: agent.id })}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 text-xs transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0 text-slate-800">
                  <AgentBeeSvg
                    variant={agent.variant}
                    status={agent.status}
                    size={22}
                    animated={false}
                  />
                  <span className="font-medium shrink-0">{agent.name}</span>
                  <span className="text-[11px] text-slate-500 truncate">
                    {agent.role.replace(' Agent', '')}
                  </span>
                </span>
                <span className={`font-mono-tabular text-[11px] font-medium shrink-0 ${statusMeta.textColor}`}>
                  {agent.status === 'paused' ? '暂停' : `${agent.tasksCompletedToday}次`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cross-Module Quick Jumps */}
      {onNavigateView && (
        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-1.5 text-[11px] font-mono-tabular">
          <button
            type="button"
            onClick={() => onNavigateView('requirements')}
            className="p-2 rounded-md bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
          >
            <div className="font-semibold text-amber-700">
              {requirements.filter((r) => r.status === 'new' || r.status === 'triaging').length}
            </div>
            <div className="text-slate-600">待排需求</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('issue')}
            className="p-2 rounded-md bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
          >
            <div className="font-semibold text-indigo-700">
              {issues.filter((i) => i.status !== 'merged' && i.status !== 'closed').length}
            </div>
            <div className="text-slate-600">待审 Issue</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('performance')}
            className="p-2 rounded-md bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
          >
            <div className="font-semibold text-blue-700">
              {performanceRecords.filter((r) => r.month === '2026-12' && r.status !== 'finalized').length}
            </div>
            <div className="text-slate-600">待定档绩效</div>
          </button>
        </div>
      )}
    </aside>
  );
});
