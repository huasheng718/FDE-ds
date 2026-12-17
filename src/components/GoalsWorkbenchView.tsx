import React, {
  useMemo,
  useState,
} from 'react';
import {
  CheckSquare,
  Edit3,
  GitBranch,
  GraduationCap,
  Plus,
  Square,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiAgentWorker,
  FdeMember,
  FdeProject,
  GoalStatus,
  MemberProbationPlan,
  OkrCanvasNode,
  OpenGlobalContextMenuFn,
  PerspectiveMode,
  RawRequirement,
  SelectedEntity,
  TaskPriority,
  WorkGoal,
} from '../types/fde';
import { FDE_RANK_SYSTEM, GOAL_PROBATION_OPTIONS } from '../config/workspaceConfig';
import { GOAL_STATUS_LABEL } from '../config/enums';
import { OkrCanvasView } from './OkrCanvasView';
import { GoalsManagementView } from './GoalsManagementView';
import { MoleCharacterSvg } from './MoleCharacterSvg';

export type GoalsSubTab = 'okr-canvas' | 'probation' | 'table';

interface GoalsWorkbenchViewProps {
  goals: WorkGoal[];
  okrNodes: OkrCanvasNode[];
  probationPlans: MemberProbationPlan[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  requirements: RawRequirement[];
  onAddOkrNode: (node: Omit<OkrCanvasNode, 'id'>) => OkrCanvasNode;
  onUpdateOkrNode: (nodeId: string, patch: Partial<OkrCanvasNode>) => void;
  onUpdateOkrNodesPositions: (
    updates: Array<{ id: string; position: { x: number; y: number } }>,
  ) => void;
  onDeleteOkrNode: (nodeId: string) => void;
  onUpdateProbationPlan: (
    memberId: string,
    patch: Partial<MemberProbationPlan>,
  ) => void;
  onAddGoalsBatch: (goals: Array<Omit<WorkGoal, 'id'>>) => void;
  onUpdateGoal: (goalId: string, patch: Partial<WorkGoal>) => void;
  onBulkUpdateGoals: (goalIds: string[], patch: Partial<WorkGoal>) => void;
  onDuplicateGoals: (goalIds: string[]) => void;
  onBulkDeleteGoals: (goalIds: string[]) => void;
  onToggleKeyResult: (goalId: string, krId: string) => void;
  onAddKeyResult: (goalId: string, title: string) => void;
  onDeleteKeyResult: (goalId: string, krId: string) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onNavigateToRequirements: () => void;
  onNotify: (text: string) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onCloseContextMenu?: () => void;
}

export function GoalsWorkbenchView({
  goals,
  okrNodes,
  probationPlans,
  members,
  aiAgents,
  projects,
  requirements,
  onAddOkrNode,
  onUpdateOkrNode,
  onUpdateOkrNodesPositions,
  onDeleteOkrNode,
  onUpdateProbationPlan,
  onAddGoalsBatch,
  onUpdateGoal,
  onBulkUpdateGoals,
  onDuplicateGoals,
  onBulkDeleteGoals,
  onToggleKeyResult,
  onAddKeyResult,
  onDeleteKeyResult,
  onLocateInCockpit,
  onNavigateToRequirements,
  onNotify,
  onOpenContextMenu,
  onCloseContextMenu,
}: GoalsWorkbenchViewProps) {
  const [activeTab, setActiveTab] = useState<GoalsSubTab>('okr-canvas');
  const [selectedProbationMemberId, setSelectedProbationMemberId] = useState<string>(
    () =>
      probationPlans.find((p) => p.enabled)?.memberId ??
      members[0]?.id ??
      'fde-lifu',
  );

  const [showNewProbForm, setShowNewProbForm] = useState(false);
  const [newProbPeriodKey, setNewProbPeriodKey] = useState('PROB-M2');
  const [newProbTitle, setNewProbTitle] = useState('');
  const [newProbTarget, setNewProbTarget] = useState('');
  const [newProbProjectId, setNewProbProjectId] = useState(projects[0]?.id ?? '');
  const [newProbPriority, setNewProbPriority] = useState<TaskPriority>('高');
  const [newProbDueDate, setNewProbDueDate] = useState('12-26');
  const [newProbKrText, setNewProbKrText] = useState('');
  const [krInputs, setKrInputs] = useState<Record<string, string>>({});

  // Direct inline edit state for probation cards
  const [editingProbGoalId, setEditingProbGoalId] = useState<string | null>(null);
  const [editingProbTargetId, setEditingProbTargetId] = useState<string | null>(
    null,
  );
  const [editingProbKr, setEditingProbKr] = useState<{
    goalId: string;
    krId: string;
  } | null>(null);

  const planMap = useMemo(
    () => new Map(probationPlans.map((p) => [p.memberId, p])),
    [probationPlans],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const activeProbMember =
    members.find((m) => m.id === selectedProbationMemberId) ?? members[0];
  const activeProbPlan: MemberProbationPlan = useMemo(() => {
    const existing = planMap.get(activeProbMember?.id ?? '');
    if (existing) return existing;
    return {
      memberId: activeProbMember?.id ?? 'fde-lifu',
      enabled: false,
      startDate: '2026-10-01',
      endDate: '2026-12-28',
      stageLabel: '试用期 M1 · 业务融入',
      targetRank: 'FDE-L2 · 独立交付工程师',
      mentorMemberId: members[0]?.id ?? 'fde-mingan',
      assessmentGate: '完成 M1/M2/M3 目标并沉淀知识资产',
    };
  }, [planMap, activeProbMember, members]);

  const probationGoalsForAll = useMemo(
    () => goals.filter((g) => g.cadence === 'probation'),
    [goals],
  );

  const memberProbationGoals = useMemo(
    () =>
      probationGoalsForAll.filter(
        (g) => g.ownerType === 'member' && g.ownerId === activeProbMember?.id,
      ),
    [probationGoalsForAll, activeProbMember],
  );

  const probationProgressAvg = useMemo(() => {
    if (memberProbationGoals.length === 0) return 0;
    const sum = memberProbationGoals.reduce((acc, g) => acc + g.progressPct, 0);
    return Math.round(sum / memberProbationGoals.length);
  }, [memberProbationGoals]);

  const okrOverview = useMemo(() => {
    if (okrNodes.length === 0) {
      return { avgProgress: 0, atRiskCount: 0, completedCount: 0 };
    }
    const sum = okrNodes.reduce((acc, n) => acc + n.progressPct, 0);
    return {
      avgProgress: Math.round(sum / okrNodes.length),
      atRiskCount: okrNodes.filter((n) => n.status === 'at_risk').length,
      completedCount: okrNodes.filter((n) => n.status === 'completed').length,
    };
  }, [okrNodes]);

  return (
    <div
      className={
        activeTab === 'okr-canvas'
          ? 'flex-1 min-h-0 flex flex-col gap-3'
          : 'space-y-4'
      }
      data-testid="goals-workbench-view"
    >
      {/* Sub-Navigation Bar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
          role="tablist"
          aria-label="目标管理视图"
        >
          <button
            type="button"
            role="tab"
            data-goals-tab="okr-canvas"
            aria-selected={activeTab === 'okr-canvas'}
            onClick={() => setActiveTab('okr-canvas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'okr-canvas'
                ? 'bg-background-primary-default text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 text-accent-600" />
            <span>OKR 拆解画布</span>
            <span className="font-mono-tabular text-[11px] text-text-tertiary">
              {okrNodes.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-goals-tab="probation"
            aria-selected={activeTab === 'probation'}
            onClick={() => setActiveTab('probation')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'probation'
                ? 'bg-background-primary-default text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-status-yellow-text" />
            <span>试用期目标</span>
            <span className="font-mono-tabular text-[11px] text-text-tertiary">
              {probationGoalsForAll.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-goals-tab="table"
            aria-selected={activeTab === 'table'}
            onClick={() => setActiveTab('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'table'
                ? 'bg-background-primary-default text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Table2 className="w-3.5 h-3.5 text-text-tertiary" />
            <span>多维明细表</span>
            <span className="font-mono-tabular text-[11px] text-text-tertiary">
              {goals.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-text-tertiary">
          <span>
            平均达成{' '}
            <strong className="text-text-primary font-semibold">
              {okrOverview.avgProgress}%
            </strong>
          </span>
          <span className="text-text-disabled" aria-hidden="true">
            ·
          </span>
          <span>
            已完成{' '}
            <strong className="text-state-success-text font-semibold">
              {okrOverview.completedCount}
            </strong>
          </span>
          {okrOverview.atRiskCount > 0 && (
            <>
              <span className="text-text-disabled" aria-hidden="true">
                ·
              </span>
              <span className="text-text-error-primary font-semibold">
                风险预警 {okrOverview.atRiskCount}
              </span>
            </>
          )}
          <span className="text-text-disabled hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline">
            试用期开启{' '}
            <strong className="text-status-yellow-text font-semibold">
              {probationPlans.filter((p) => p.enabled).length}
            </strong>{' '}
            人
          </span>
        </div>
      </div>

      {/* TAB 1: OKR 无限拆解画布 */}
      {activeTab === 'okr-canvas' && (
        <div
          className="w-full flex-1 min-h-0 flex flex-col"
          data-testid="okr-canvas-container"
        >
          <OkrCanvasView
            nodes={okrNodes}
            members={members}
            requirements={requirements}
            onAddNode={onAddOkrNode}
            onUpdateNode={onUpdateOkrNode}
            onUpdateNodesPositions={onUpdateOkrNodesPositions}
            onDeleteNode={onDeleteOkrNode}
            onNavigateToRequirements={onNavigateToRequirements}
            onOpenContextMenu={onOpenContextMenu}
            onCloseContextMenu={onCloseContextMenu}
          />
        </div>
      )}

      {/* TAB 2: 试用期目标（单独页签，按每个人设置） */}
      {activeTab === 'probation' && activeProbMember && (
        <div className="space-y-4" data-testid="probation-goals-tab">
          {/* Per-Member Switcher */}
          <div className="bg-background-primary-default border border-border-button-default rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {members.map((m) => {
                const isSelected = m.id === activeProbMember.id;
                const plan = planMap.get(m.id);
                const count = probationGoalsForAll.filter(
                  (g) => g.ownerType === 'member' && g.ownerId === m.id,
                ).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-probation-member={m.id}
                    onClick={() => {
                      setSelectedProbationMemberId(m.id);
                      setShowNewProbForm(false);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-accent-600 text-text-white border-accent-600'
                        : 'bg-background-primary-default text-text-secondary border-border-button-default hover:bg-background-secondary-default hover:border-border-button-hover'
                    }`}
                  >
                    <MoleCharacterSvg
                      variant={m.moleVariant}
                      status="nominal"
                      size={20}
                    />
                    <span className="font-semibold">{m.name}</span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        isSelected
                          ? 'text-text-disabled'
                          : plan?.enabled
                          ? 'text-status-yellow-text font-semibold'
                          : 'text-text-tertiary'
                      }`}
                    >
                      {plan?.enabled ? '试用' : '转正'} · {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="toggle-new-probation-goal-btn"
              onClick={() => setShowNewProbForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showNewProbForm ? '收起表单' : `新增 ${activeProbMember.name} 试用期目标`}</span>
            </button>
          </div>

          {/* Per-Member Probation Configuration Card */}
          <section
            className="bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-4 text-xs"
            data-testid="probation-member-config"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-separator-border">
              <div className="flex items-center gap-2.5">
                <MoleCharacterSvg
                  variant={activeProbMember.moleVariant}
                  status="nominal"
                  size={28}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-text-primary">
                      {activeProbMember.name} · 个人试用期考核配置
                    </span>
                    <span className="text-text-tertiary">{activeProbMember.teamGroup}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="font-mono-tabular text-text-secondary">
                  达成均值{' '}
                  <span className="font-bold text-text-primary">
                    {probationProgressAvg}%
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-text-primary">
                  <input
                    type="checkbox"
                    checked={activeProbPlan.enabled}
                    onChange={(e) =>
                      onUpdateProbationPlan(activeProbMember.id, {
                        enabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-accent-600 rounded cursor-pointer"
                  />
                  <span>{activeProbPlan.enabled ? '试用期考核中' : '已转正 / 考察归档'}</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-text-secondary">当前阶段</span>
                <input
                  type="text"
                  value={activeProbPlan.stageLabel}
                  onChange={(e) =>
                    onUpdateProbationPlan(activeProbMember.id, {
                      stageLabel: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg text-text-primary"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-text-secondary">开始日期</span>
                <input
                  type="date"
                  value={activeProbPlan.startDate}
                  onChange={(e) =>
                    onUpdateProbationPlan(activeProbMember.id, {
                      startDate: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg font-mono-tabular text-text-primary"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-text-secondary">转正评审日</span>
                <input
                  type="date"
                  value={activeProbPlan.endDate}
                  onChange={(e) =>
                    onUpdateProbationPlan(activeProbMember.id, {
                      endDate: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg font-mono-tabular text-text-primary"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-text-secondary">目标职级</span>
                <select
                  value={activeProbPlan.targetRank}
                  onChange={(e) =>
                    onUpdateProbationPlan(activeProbMember.id, {
                      targetRank: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg text-text-primary"
                >
                  <option value={activeProbPlan.targetRank}>
                    {activeProbPlan.targetRank}
                  </option>
                  {FDE_RANK_SYSTEM.map((r) => {
                    const label = `${r.code} · ${r.name}`;
                    if (label === activeProbPlan.targetRank) return null;
                    return (
                      <option key={r.code} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-text-secondary">直属导师</span>
                <select
                  value={activeProbPlan.mentorMemberId}
                  onChange={(e) =>
                    onUpdateProbationPlan(activeProbMember.id, {
                      mentorMemberId: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg text-text-primary"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-text-secondary">转正通关验收标准</span>
              <input
                type="text"
                value={activeProbPlan.assessmentGate}
                onChange={(e) =>
                  onUpdateProbationPlan(activeProbMember.id, {
                    assessmentGate: e.target.value,
                  })
                }
                className="w-full px-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg text-text-primary"
              />
            </label>
          </section>

          {/* Add New Probation Goal Form */}
          {showNewProbForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newProbTitle.trim()) return;
                const periodOpt =
                  GOAL_PROBATION_OPTIONS.find((o) => o.key === newProbPeriodKey) ??
                  GOAL_PROBATION_OPTIONS[0];
                const krLines = newProbKrText
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean);
                onAddGoalsBatch([
                  {
                    cadence: 'probation',
                    periodKey: periodOpt.key,
                    periodLabel: periodOpt.label,
                    title: `${activeProbMember.name}：${newProbTitle.trim()}`,
                    targetLabel: newProbTarget.trim() || '按期完成试用期阶段验收',
                    ownerType: 'member',
                    ownerId: activeProbMember.id,
                    projectId: newProbProjectId || undefined,
                    priority: newProbPriority,
                    status: 'planned',
                    progressPct: 0,
                    dueDate: newProbDueDate.trim() || '12-26',
                    keyResults: krLines.map((line, i) => ({
                      id: `kr-p-${Date.now()}-${i}`,
                      title: line,
                      done: false,
                    })),
                  },
                ]);
                setNewProbTitle('');
                setNewProbTarget('');
                setNewProbKrText('');
                setShowNewProbForm(false);
              }}
              className="bg-background-primary-default border border-accent-200 rounded-xl p-5 space-y-3 text-xs"
            >
              <div className="font-bold text-text-primary">
                新增 {activeProbMember.name} 试用期目标
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                <select
                  value={newProbPeriodKey}
                  onChange={(e) => setNewProbPeriodKey(e.target.value)}
                  className="px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                >
                  {GOAL_PROBATION_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newProbProjectId}
                  onChange={(e) => setNewProbProjectId(e.target.value)}
                  className="px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                >
                  <option value="">通用跨区考核</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newProbPriority}
                  onChange={(e) => setNewProbPriority(e.target.value as TaskPriority)}
                  className="px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                >
                  <option value="高">高优先级</option>
                  <option value="中">中优先级</option>
                  <option value="常规">常规优先级</option>
                </select>
                <input
                  type="text"
                  value={newProbDueDate}
                  onChange={(e) => setNewProbDueDate(e.target.value)}
                  placeholder="截止日（如 12-26）"
                  className="px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg font-mono-tabular"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newProbTitle}
                  onChange={(e) => setNewProbTitle(e.target.value)}
                  placeholder="试用期目标标题..."
                  className="px-3 py-2 bg-background-primary-default border border-border-button-default rounded-lg"
                />
                <input
                  type="text"
                  value={newProbTarget}
                  onChange={(e) => setNewProbTarget(e.target.value)}
                  placeholder="量化验收指标（Target）..."
                  className="px-3 py-2 bg-background-primary-default border border-border-button-default rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                value={newProbKrText}
                onChange={(e) => setNewProbKrText(e.target.value)}
                placeholder="拆解 KR 关键结果（每行一条）"
                className="w-full px-3 py-2 bg-background-primary-default border border-border-button-default rounded-lg resize-y"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewProbForm(false)}
                  className="px-3 py-1.5 text-text-secondary hover:bg-background-tertiary-default rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-accent-600 hover:bg-accent-700 text-text-white rounded-lg cursor-pointer"
                >
                  保存至 {activeProbMember.name} 试用期
                </button>
              </div>
            </form>
          )}

          {/* Member Probation Goals List (M1 / M2 / M3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {GOAL_PROBATION_OPTIONS.map((stage, stageIdx) => {
              const stageGoals = memberProbationGoals.filter(
                (g) => g.periodKey === stage.key,
              );
              const stageAvg =
                stageGoals.length > 0
                  ? Math.round(
                      stageGoals.reduce((acc, g) => acc + g.progressPct, 0) /
                        stageGoals.length,
                    )
                  : 0;
              return (
                <section
                  key={stage.key}
                  data-probation-stage={stage.key}
                  className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-background-secondary-default/70 border-b border-border-button-default flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-tabular text-[11px] font-bold text-status-yellow-text shrink-0">
                        0{stageIdx + 1}.
                      </span>
                      <span className="text-xs font-bold text-text-primary truncate">
                        {stage.label}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-text-tertiary shrink-0">
                      {stageGoals.length} 项 · {stageAvg}%
                    </span>
                  </div>

                  {stageGoals.length === 0 ? (
                    <div className="m-4 py-8 text-center text-xs text-text-tertiary border border-dashed border-border-button-default rounded-lg">
                      暂无该阶段目标
                    </div>
                  ) : (
                    <div className="divide-y divide-separator-border">
                      {stageGoals.map((goal) => {
                        const isEditingTitle = editingProbGoalId === goal.id;
                        const isEditingTarget = editingProbTargetId === goal.id;
                        return (
                          <div
                            key={goal.id}
                            data-probation-goal-id={goal.id}
                            onContextMenu={(e) => {
                              onOpenContextMenu(e, {
                                subtitle: goal.periodLabel,
                                title: goal.title,
                                quickGroups: [
                                  {
                                    columns: 4,
                                    options: (
                                      [
                                        'planned',
                                        'in_progress',
                                        'at_risk',
                                        'completed',
                                      ] as const
                                    ).map((st) => ({
                                      id: `prob-status-${st}`,
                                      label: GOAL_STATUS_LABEL[st],
                                      active: goal.status === st,
                                      onSelect: () => onUpdateGoal(goal.id, { status: st }),
                                    })),
                                  },
                                  {
                                    label: '切换试用期阶段',
                                    columns: 3,
                                    options: GOAL_PROBATION_OPTIONS.map((opt) => ({
                                      id: `prob-stage-${opt.key}`,
                                      label: opt.key.replace('PROB-', ''),
                                      active: goal.periodKey === opt.key,
                                      tone: 'amber' as const,
                                      onSelect: () =>
                                        onUpdateGoal(goal.id, {
                                          periodKey: opt.key,
                                          periodLabel: opt.label,
                                        }),
                                    })),
                                  },
                                ],
                                actions: [
                                  {
                                    id: 'prob-edit-title',
                                    label: '直接编辑目标标题',
                                    onSelect: () => setEditingProbGoalId(goal.id),
                                  },
                                  {
                                    id: 'prob-edit-target',
                                    label: '直接编辑验收指标',
                                    onSelect: () => setEditingProbTargetId(goal.id),
                                  },
                                  {
                                    id: 'prob-locate',
                                    label: '在 2.5D 驾驶舱定位',
                                    onSelect: () =>
                                      onLocateInCockpit(
                                        goal.projectId
                                          ? { type: 'project', id: goal.projectId }
                                          : {
                                              type: goal.ownerType,
                                              id: goal.ownerId,
                                            },
                                        'isometric',
                                      ),
                                  },
                                  {
                                    id: 'prob-duplicate',
                                    label: '复制目标卡片',
                                    onSelect: () => onDuplicateGoals([goal.id]),
                                  },
                                  {
                                    id: 'prob-delete',
                                    label: '删除此目标',
                                    tone: 'danger',
                                    dividerBefore: true,
                                    onSelect: () => onBulkDeleteGoals([goal.id]),
                                  },
                                ],
                              });
                            }}
                            className="p-4 hover:bg-background-secondary-default/70 space-y-2.5 text-xs transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              {isEditingTitle ? (
                                <textarea
                                  autoFocus
                                  rows={2}
                                  aria-label="编辑试用期目标标题"
                                  value={goal.title}
                                  onChange={(e) =>
                                    onUpdateGoal(goal.id, { title: e.target.value })
                                  }
                                  onBlur={() => setEditingProbGoalId(null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      setEditingProbGoalId(null);
                                    }
                                    if (e.key === 'Escape') {
                                      setEditingProbGoalId(null);
                                    }
                                  }}
                                  className="flex-1 px-2 py-1 bg-background-primary-default border border-accent-400 rounded font-semibold text-text-primary focus:outline-none resize-none"
                                />
                              ) : (
                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setEditingProbGoalId(goal.id)}
                                  className="group/ptitle flex-1 font-semibold text-text-primary leading-snug rounded px-1 -mx-1 py-0.5 hover:bg-background-primary-default cursor-text flex items-start justify-between gap-1"
                                >
                                  <span>{goal.title}</span>
                                  <Edit3 className="w-3 h-3 text-text-disabled group-hover/ptitle:text-accent-600 shrink-0 mt-0.5" />
                                </div>
                              )}
                              <button
                                type="button"
                                aria-label="删除试用期目标"
                                onClick={() => onBulkDeleteGoals([goal.id])}
                                className="text-text-tertiary hover:text-text-error-primary cursor-pointer shrink-0 mt-0.5"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {isEditingTarget ? (
                              <input
                                type="text"
                                autoFocus
                                aria-label="编辑验收指标"
                                value={goal.targetLabel}
                                onChange={(e) =>
                                  onUpdateGoal(goal.id, {
                                    targetLabel: e.target.value,
                                  })
                                }
                                onBlur={() => setEditingProbTargetId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === 'Escape') {
                                    setEditingProbTargetId(null);
                                  }
                                }}
                                className="w-full px-2 py-1 text-[11px] bg-background-primary-default border border-accent-400 rounded text-text-primary focus:outline-none"
                              />
                            ) : (
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => setEditingProbTargetId(goal.id)}
                                className="text-[11px] text-text-secondary hover:bg-background-primary-default rounded px-1 -mx-1 py-0.5 cursor-text"
                              >
                                目标：{goal.targetLabel}
                              </div>
                            )}

                            <div className="grid grid-cols-12 gap-1.5 items-center text-[11px] font-mono-tabular">
                              <select
                                aria-label="关联矿区"
                                value={goal.projectId ?? ''}
                                onChange={(e) =>
                                  onUpdateGoal(goal.id, {
                                    projectId: e.target.value || undefined,
                                  })
                                }
                                className="col-span-5 px-1.5 py-1 bg-background-primary-default border border-border-button-default rounded text-text-secondary truncate"
                              >
                                <option value="">通用</option>
                                {projects.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                aria-label="截止日期"
                                value={goal.dueDate}
                                onChange={(e) =>
                                  onUpdateGoal(goal.id, { dueDate: e.target.value })
                                }
                                className="col-span-3 px-1.5 py-1 bg-background-primary-default border border-border-button-default rounded text-center text-text-secondary"
                              />
                              <select
                                aria-label="目标状态"
                                value={goal.status}
                                onChange={(e) =>
                                  onUpdateGoal(goal.id, {
                                    status: e.target.value as GoalStatus,
                                  })
                                }
                                className="col-span-4 px-1.5 py-1 bg-background-primary-default border border-border-button-default rounded text-text-secondary"
                              >
                                {Object.entries(GOAL_STATUS_LABEL).map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Direct Editable Progress */}
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-background-secondary-hover rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-status-yellow-text transition-all"
                                  style={{ width: `${goal.progressPct}%` }}
                                />
                              </div>
                              <div className="flex items-center gap-0.5 font-mono-tabular text-[11px]">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  aria-label="进度百分比"
                                  value={goal.progressPct}
                                  onChange={(e) =>
                                    onUpdateGoal(goal.id, {
                                      progressPct: Number(e.target.value || 0),
                                    })
                                  }
                                  className="w-11 px-1 py-0.5 text-right bg-background-primary-default border border-border-button-default rounded font-semibold text-text-primary"
                                />
                                <span className="text-text-tertiary">%</span>
                              </div>
                            </div>

                            {/* Key Results */}
                            <div className="space-y-1 pt-1 border-t border-border-button-default/70">
                              {goal.keyResults.map((kr) => {
                                const isEditingThisKr =
                                  editingProbKr?.goalId === goal.id &&
                                  editingProbKr.krId === kr.id;
                                return (
                                  <div
                                    key={kr.id}
                                    className="group/pkr flex items-start justify-between gap-1.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => onToggleKeyResult(goal.id, kr.id)}
                                      className="shrink-0 mt-0.5 cursor-pointer"
                                    >
                                      {kr.done ? (
                                        <CheckSquare className="w-3.5 h-3.5 text-state-success-text" />
                                      ) : (
                                        <Square className="w-3.5 h-3.5 text-text-tertiary" />
                                      )}
                                    </button>
                                    {isEditingThisKr ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={kr.title}
                                        onChange={(e) =>
                                          onUpdateGoal(goal.id, {
                                            keyResults: goal.keyResults.map((item) =>
                                              item.id === kr.id
                                                ? { ...item, title: e.target.value }
                                                : item,
                                            ),
                                          })
                                        }
                                        onBlur={() => setEditingProbKr(null)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === 'Escape') {
                                            setEditingProbKr(null);
                                          }
                                        }}
                                        className="flex-1 px-1.5 py-0.5 text-[11px] bg-background-primary-default border border-accent-400 rounded text-text-primary focus:outline-none"
                                      />
                                    ) : (
                                      <span
                                        onClick={() =>
                                          setEditingProbKr({
                                            goalId: goal.id,
                                            krId: kr.id,
                                          })
                                        }
                                        className={`flex-1 text-[11px] leading-snug cursor-text rounded px-0.5 hover:bg-background-primary-default ${
                                          kr.done
                                            ? 'line-through text-text-tertiary'
                                            : 'text-text-secondary'
                                        }`}
                                      >
                                        {kr.title}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      aria-label="删除 KR"
                                      onClick={() => onDeleteKeyResult(goal.id, kr.id)}
                                      className="opacity-0 group-hover/pkr:opacity-100 text-text-tertiary hover:text-text-error-primary cursor-pointer shrink-0"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                );
                              })}

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const txt = (krInputs[goal.id] ?? '').trim();
                                  if (!txt) return;
                                  onAddKeyResult(goal.id, txt);
                                  setKrInputs((prev) => ({ ...prev, [goal.id]: '' }));
                                }}
                                className="flex items-center gap-1 pt-1"
                              >
                                <input
                                  type="text"
                                  value={krInputs[goal.id] ?? ''}
                                  onChange={(e) =>
                                    setKrInputs((prev) => ({
                                      ...prev,
                                      [goal.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="追加 KR..."
                                  className="flex-1 px-2 py-1 text-[11px] bg-background-primary-default border border-border-button-default rounded"
                                />
                                <button
                                  type="submit"
                                  className="px-2 py-1 text-[11px] bg-accent-600 text-text-white rounded hover:bg-accent-700 cursor-pointer"
                                >
                                  +
                                </button>
                              </form>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: 多维明细表（保留既有全部能力） */}
      {activeTab === 'table' && (
        <GoalsManagementView
          goals={goals}
          members={members}
          aiAgents={aiAgents}
          projects={projects}
          onAddGoalsBatch={onAddGoalsBatch}
          onUpdateGoal={onUpdateGoal}
          onBulkUpdateGoals={onBulkUpdateGoals}
          onDuplicateGoals={onDuplicateGoals}
          onBulkDeleteGoals={onBulkDeleteGoals}
          onToggleKeyResult={onToggleKeyResult}
          onAddKeyResult={onAddKeyResult}
          onDeleteKeyResult={onDeleteKeyResult}
          onLocateInCockpit={onLocateInCockpit}
          onNotify={onNotify}
          onCloseGlobalContextMenu={onCloseContextMenu}
        />
      )}
    </div>
  );
}
