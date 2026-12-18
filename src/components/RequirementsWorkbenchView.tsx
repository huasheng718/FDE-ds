import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FilePlus2,
  Inbox,
  Link2,
  ListPlus,
  Plus,
  Search,
  Target,
  Trash2,
  X,
  Loader2,
} from 'lucide-react';
import { InputBase } from '@/components/base/input/input';
import {
  AiAgentWorker,
  FdeMember,
  FdeProject,
  FdeTask,
  GoalCadence,
  GoalOwnerType,
  OpenGlobalContextMenuFn,
  RequirementSourceChannel,
  RequirementStatus,
  RawRequirement,
  TaskPriority,
  WorkGoal,
} from '../types/fde';
import {
  GOAL_MONTH_OPTIONS,
  GOAL_PROBATION_OPTIONS,
  GOAL_WEEK_OPTIONS,
} from '../config/workspaceConfig';
import {
  NewTaskPayload,
  inferTaskStatus,
  inferTaskType,
} from '../utils/taskHelpers';
import {
  GOAL_CADENCE_LABEL,
  REQ_SOURCE_CHANNELS,
  REQ_STATUS_META,
  TASK_PRIORITY_TEXT_COLOR,
  TASK_STATUS_META,
  TASK_TYPE_META,
} from '../config/enums';
import MDEditor from '@uiw/react-md-editor';
import '@uiw/react-md-editor/markdown-editor.css';
import '@uiw/react-markdown-preview/markdown.css';
import { apiClient } from '../utils/apiClient';
import { deriveRequirementFallbackTitle } from '../utils/requirementTitle';
import { ConvertRequirementToTasksModal } from './ConvertRequirementToTasksModal';
import { addLocalDays, formatLocalDate, formatLocalMonthDay } from '../utils/date';
import { MoleCharacterSvg } from './MoleCharacterSvg';

export interface NewRequirementPayload {
  title: string;
  rawDescription: string;
  requesterName: string;
  requesterDept: string;
  sourceChannel: RequirementSourceChannel;
  ownerMemberId: string;
  projectId?: string;
  priority: TaskPriority;
  receivedDate: string;
  expectedDueDate?: string;
  notes?: string;
}

export interface PlanNewGoalPayload {
  cadence: GoalCadence;
  periodKey: string;
  periodLabel: string;
  title: string;
  targetLabel: string;
  ownerType: GoalOwnerType;
  ownerId: string;
  projectId?: string;
  parentMonthlyGoalId?: string;
  priority: TaskPriority;
  dueDate: string;
  keyResults: Array<{ title: string }>;
}

interface RequirementsWorkbenchViewProps {
  requirements: RawRequirement[];
  goals: WorkGoal[];
  tasks: FdeTask[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  onAddRequirement: (payload: NewRequirementPayload) => RawRequirement;
  onUpdateRequirement: (reqId: string, patch: Partial<RawRequirement>) => void;
  onDeleteRequirement: (reqId: string) => void;
  onPlanToNewGoal: (reqId: string, goalPayload: PlanNewGoalPayload) => void;
  onLinkToExistingGoal: (reqId: string, goalId: string, appendKrTitle?: string) => void;
  onConvertRequirementToTasks: (
    reqId: string,
    tasks: NewTaskPayload[],
    markRequirementPlanned: boolean,
  ) => void;
  onGoToGoals: () => void;
  onGoToTasks: () => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}


function getPeriodOptions(cadence: GoalCadence) {
  if (cadence === 'monthly') return GOAL_MONTH_OPTIONS;
  if (cadence === 'probation') return GOAL_PROBATION_OPTIONS;
  return GOAL_WEEK_OPTIONS;
}

function getDefaultDueDate(cadence: GoalCadence) {
  if (cadence === 'monthly') return formatLocalMonthDay(addLocalDays(14));
  if (cadence === 'probation') return formatLocalMonthDay(addLocalDays(21));
  return formatLocalMonthDay(addLocalDays(5));
}

export function RequirementsWorkbenchView({
  requirements,
  goals,
  tasks,
  members,
  aiAgents,
  projects,
  onAddRequirement,
  onUpdateRequirement,
  onDeleteRequirement,
  onPlanToNewGoal,
  onLinkToExistingGoal,
  onConvertRequirementToTasks,
  onGoToGoals,
  onGoToTasks,
  onOpenContextMenu,
}: RequirementsWorkbenchViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | RequirementStatus>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected requirement for detail drawer
  const [detailReqId, setDetailReqId] = useState<string | null>(null);

  // Add Requirement Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formRawDesc, setFormRawDesc] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [formReqDept, setFormReqDept] = useState('');
  const [formReqName, setFormReqName] = useState('');
  const [formChannel, setFormChannel] = useState<RequirementSourceChannel>('业务 BP 访谈');
  const [formOwnerId, setFormOwnerId] = useState<string>(members[0]?.id ?? 'fde-chuke');
  const [formProjectId, setFormProjectId] = useState<string>(projects[0]?.id ?? '');
  const [formPriority, setFormPriority] = useState<TaskPriority>('高');
  const [formReceivedDate, setFormReceivedDate] = useState(() => formatLocalDate());
  const [formExpectedDue, setFormExpectedDue] = useState(() => formatLocalMonthDay(addLocalDays(7)));
  const [formNotes, setFormNotes] = useState('');
  const [planImmediately, setPlanImmediately] = useState(false);

  // Plan to Goal Modal State
  const [planningReqId, setPlanningReqId] = useState<string | null>(null);
  const [convertingReqId, setConvertingReqId] = useState<string | null>(null);
  const [planMode, setPlanMode] = useState<'new' | 'existing'>('new');

  // New goal fields inside Plan modal
  const [goalCadence, setGoalCadence] = useState<GoalCadence>('weekly');
  const [goalPeriodKey, setGoalPeriodKey] = useState<string>(GOAL_WEEK_OPTIONS[1].key);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetLabel, setGoalTargetLabel] = useState('');
  const [goalOwnerComposite, setGoalOwnerComposite] = useState<string>('member::fde-chuke');
  const [goalProjectId, setGoalProjectId] = useState<string>('');
  const [goalParentMonthlyId, setGoalParentMonthlyId] = useState<string>('');
  const [goalPriority, setGoalPriority] = useState<TaskPriority>('高');
  const [goalDueDate, setGoalDueDate] = useState(() => getDefaultDueDate('weekly'));
  const [goalKrDrafts, setGoalKrDrafts] = useState<string[]>([]);
  const [newKrInput, setNewKrInput] = useState('');

  // Existing goal linking fields inside Plan modal
  const [existingGoalSearch, setExistingGoalSearch] = useState('');
  const [selectedExistingGoalId, setSelectedExistingGoalId] = useState<string>('');
  const [appendKrChecked, setAppendKrChecked] = useState(true);
  const [appendKrTitle, setAppendKrTitle] = useState('');

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const tasksByReqId = useMemo(() => {
    const map = new Map<string, FdeTask[]>();
    const taskMap = new Map(tasks.map((t) => [t.id, t]));
    for (const req of requirements) {
      const seen = new Set<string>();
      const list: FdeTask[] = [];
      for (const tid of req.plannedTaskIds ?? []) {
        const t = taskMap.get(tid);
        if (t && !seen.has(t.id)) {
          seen.add(t.id);
          list.push(t);
        }
      }
      for (const t of tasks) {
        if (t.sourceRequirementId === req.id && !seen.has(t.id)) {
          seen.add(t.id);
          list.push(t);
        }
      }
      map.set(req.id, list);
    }
    return map;
  }, [requirements, tasks]);
  const monthlyGoals = useMemo(
    () => goals.filter((g) => g.cadence === 'monthly'),
    [goals],
  );

  const summaryStats = useMemo(() => {
    const total = requirements.length;
    const pending = requirements.filter(
      (r) => r.status === 'new' || r.status === 'triaging',
    );
    const highPending = pending.filter((r) => r.priority === '高').length;
    const plannedCount = requirements.filter((r) => r.status === 'planned').length;
    const plannedRate = total > 0 ? Math.round((plannedCount / total) * 100) : 0;
    const today = formatLocalDate();
    const yesterday = formatLocalDate(addLocalDays(-1));
    const recentCount = requirements.filter(
      (r) => r.receivedDate === today || r.receivedDate === yesterday,
    ).length;
    const coveredProjects = new Set(
      requirements.map((r) => r.projectId).filter(Boolean),
    ).size;

    return {
      total,
      pendingCount: pending.length,
      highPending,
      plannedCount,
      plannedRate,
      recentCount,
      coveredProjects,
    };
  }, [requirements]);

  const filteredRequirements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (ownerFilter !== 'all' && r.ownerMemberId !== ownerFilter) return false;
      if (projectFilter !== 'all') {
        if (projectFilter === '__none__' && r.projectId) return false;
        if (projectFilter !== '__none__' && r.projectId !== projectFilter) return false;
      }
      if (!q) return true;
      const ownerName = memberMap.get(r.ownerMemberId)?.name ?? '';
      const projName = r.projectId ? projectMap.get(r.projectId)?.name ?? '' : '';
      return (
        r.code.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.rawDescription.toLowerCase().includes(q) ||
        r.requesterDept.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        ownerName.toLowerCase().includes(q) ||
        projName.toLowerCase().includes(q)
      );
    });
  }, [requirements, statusFilter, ownerFilter, projectFilter, searchQuery, memberMap, projectMap]);

  const detailReq = useMemo(
    () => (detailReqId ? requirements.find((r) => r.id === detailReqId) ?? null : null),
    [requirements, detailReqId],
  );

  const planningReq = useMemo(
    () => (planningReqId ? requirements.find((r) => r.id === planningReqId) ?? null : null),
    [requirements, planningReqId],
  );

  const filteredExistingGoals = useMemo(() => {
    const q = existingGoalSearch.trim().toLowerCase();
    return goals.filter((g) => {
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.periodLabel.toLowerCase().includes(q) ||
        g.targetLabel.toLowerCase().includes(q)
      );
    });
  }, [goals, existingGoalSearch]);

  const resetAddForm = () => {
    setFormRawDesc('');
    setReqError(null);
    setFormReqDept('');
    setFormReqName('');
    setFormChannel('业务 BP 访谈');
    setFormOwnerId(members[0]?.id ?? 'fde-chuke');
    setFormProjectId(projects[0]?.id ?? '');
    setFormPriority('高');
    setFormReceivedDate(formatLocalDate());
    setFormExpectedDue(formatLocalMonthDay(addLocalDays(7)));
    setFormNotes('');
    setPlanImmediately(false);
  };

  const openPlanModalForReq = (req: RawRequirement) => {
    setPlanningReqId(req.id);
    setPlanMode('new');
    setGoalCadence('weekly');
    setGoalPeriodKey(GOAL_WEEK_OPTIONS[1].key);
    setGoalTitle(req.title);
    setGoalTargetLabel(
      `响应「${req.requesterDept}」原始需求，按期完成交付并签收`,
    );
    setGoalOwnerComposite(`member::${req.ownerMemberId}`);
    setGoalProjectId(req.projectId ?? '');
    const matchedMonthly = monthlyGoals.find((mg) => mg.projectId === req.projectId);
    setGoalParentMonthlyId(matchedMonthly?.id ?? '');
    setGoalPriority(req.priority);
    setGoalDueDate(req.expectedDueDate || getDefaultDueDate('weekly'));
    setGoalKrDrafts([
      `对齐「${req.requesterDept} · ${req.requesterName}」需求边界与验收口径`,
      `完成实施联调并反馈验收结果`,
    ]);
    setNewKrInput('');

    // Existing goal mode defaults
    setExistingGoalSearch('');
    const candidateExisting =
      goals.find((g) => g.projectId === req.projectId && g.status !== 'completed') ??
      goals[0];
    setSelectedExistingGoalId(candidateExisting?.id ?? '');
    setAppendKrChecked(true);
    setAppendKrTitle(`[${req.code}] ${req.title}`);
  };

  const handleSubmitAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqSubmitting) return;
    const rawDescription = formRawDesc.trim();
    if (!rawDescription) {
      setReqError('请填写原始需求原话或业务上下文。');
      return;
    }
    setReqSubmitting(true);
    setReqError(null);
    const shouldPlanImmediately = planImmediately;
    try {
      let title = '';
      try {
        const result = await apiClient.summarizeRequirementTitle(rawDescription);
        title = result.title?.trim() ?? '';
      } catch {
        title = '';
      }
      const created = onAddRequirement({
        title: title || deriveRequirementFallbackTitle(rawDescription),
        rawDescription,
        requesterDept: formReqDept.trim() || '业务部门',
        requesterName: formReqName.trim() || '业务方',
        sourceChannel: formChannel,
        ownerMemberId: formOwnerId,
        projectId: formProjectId || undefined,
        priority: formPriority,
        receivedDate: formReceivedDate || formatLocalDate(),
        expectedDueDate: formExpectedDue.trim() || undefined,
        notes: formNotes.trim() || undefined,
      });
      setIsAddModalOpen(false);
      resetAddForm();
      if (shouldPlanImmediately) {
        openPlanModalForReq(created);
      } else {
        setDetailReqId(created.id);
      }
    } catch (error) {
      setReqError(error instanceof Error ? error.message : '登记需求失败，请稍后重试');
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleAddDraftKr = () => {
    const val = newKrInput.trim();
    if (!val) return;
    setGoalKrDrafts((prev) => [...prev, val]);
    setNewKrInput('');
  };

  const handleConfirmPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planningReq) return;
    if (planMode === 'new') {
      if (!goalTitle.trim()) return;
      const [oType, oId] = goalOwnerComposite.split('::');
      const ownerType: GoalOwnerType = oType === 'agent' ? 'agent' : 'member';
      const periodOpts = getPeriodOptions(goalCadence);
      const periodLabel =
        periodOpts.find((o) => o.key === goalPeriodKey)?.label ?? goalPeriodKey;
      onPlanToNewGoal(planningReq.id, {
        cadence: goalCadence,
        periodKey: goalPeriodKey,
        periodLabel,
        title: goalTitle.trim(),
        targetLabel: goalTargetLabel.trim() || '按期完成核心交付并验收',
        ownerType,
        ownerId: oId || planningReq.ownerMemberId,
        projectId: goalProjectId || undefined,
        parentMonthlyGoalId:
          goalCadence === 'weekly' && goalParentMonthlyId
            ? goalParentMonthlyId
            : undefined,
        priority: goalPriority,
        dueDate: goalDueDate.trim() || getDefaultDueDate(goalCadence),
        keyResults: goalKrDrafts
          .map((t) => t.trim())
          .filter(Boolean)
          .map((title) => ({ title })),
      });
    } else {
      if (!selectedExistingGoalId) return;
      onLinkToExistingGoal(
        planningReq.id,
        selectedExistingGoalId,
        appendKrChecked ? appendKrTitle.trim() || planningReq.title : undefined,
      );
    }
    setPlanningReqId(null);
  };

  return (
    <div className="space-y-4" data-testid="requirements-workbench-view">
      {/* 4-Column Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">原始需求池</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.total} 条
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              待规划 {summaryStats.pendingCount}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">待评审 / 评估拆解</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-status-yellow-text">
              {summaryStats.pendingCount} 条
            </span>
            <span
              className={`text-xs font-mono-tabular font-medium ${
                summaryStats.highPending > 0 ? 'text-text-error-primary' : 'text-text-tertiary'
              }`}
            >
              高优先级 {summaryStats.highPending}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">已规划进目标</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-state-success-text">
              {summaryStats.plannedCount} 条
            </span>
            <span className="text-xs font-mono-tabular text-accent-600 font-medium">
              转化率 {summaryStats.plannedRate}%
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">近两日新收需求</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.recentCount} 条
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              覆盖 {summaryStats.coveredProjects} 个矿区
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Intake Toolbar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
            role="tablist"
            aria-label="需求状态筛选"
          >
            {(
              [
                { id: 'all', label: '全部需求' },
                { id: 'new', label: '待评审' },
                { id: 'triaging', label: '评估中' },
                { id: 'planned', label: '已规划目标' },
                { id: 'deferred', label: '已暂缓' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="按登记成员筛选需求"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
          >
            <option value="all">全部登记人</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="按矿区项目筛选需求"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
          >
            <option value="all">全部矿区项目</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
            <option value="__none__">暂未归属项目</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InputBase
            type="text"
            size="small"
            aria-label="搜索原始需求"
            leadingIcon={Search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索编号、原话、提出部门..."
            fieldClassName="w-52"
          />

          <button
            type="button"
            data-testid="open-add-requirement-btn"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>登记原始需求</span>
          </button>
        </div>
      </div>

      {/* Main Requirements Table + Optional Detail Drawer Split */}
      <div className={`grid gap-4 ${detailReq ? 'lg:grid-cols-12 items-start' : 'grid-cols-1'}`}>
        <div
          className={`bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden ${
            detailReq ? 'lg:col-span-8' : ''
          }`}
        >
          <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Inbox className="w-4 h-4 text-accent-600" />
              <h2 className="text-sm font-semibold text-text-primary">
                成员原始需求登记台账
              </h2>
              <span className="text-xs font-mono-tabular text-text-tertiary">
                {filteredRequirements.length} 条
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToGoals}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer whitespace-nowrap"
            >
              <span>前往目标多维表</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {filteredRequirements.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-xs text-text-tertiary">当前筛选条件下暂无已登记的原始需求</p>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>登记第一条原始需求</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-button-default bg-background-secondary-default/70 text-[11px] font-medium text-text-tertiary">
                    <th className="py-2.5 px-4 whitespace-nowrap">编号 / 日期</th>
                    <th className="py-2.5 px-3 min-w-[260px]">原始需求与提出方</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">登记人</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">关联项目</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">优先级</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">流转状态</th>
                    <th className="py-2.5 px-3 min-w-[160px]">已规划目标</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border text-xs">
                  {filteredRequirements.map((req) => {
                    const owner = memberMap.get(req.ownerMemberId);
                    const proj = req.projectId ? projectMap.get(req.projectId) : undefined;
                    const linkedGoals = req.plannedGoalIds
                      .map((gid) => goalMap.get(gid))
                      .filter((g): g is WorkGoal => Boolean(g));
                    const linkedTasks = tasksByReqId.get(req.id) ?? [];
                    const isSelected = detailReq?.id === req.id;

                    return (
                      <tr
                        key={req.id}
                        data-requirement-id={req.id}
                        onClick={() =>
                          setDetailReqId((prev) => (prev === req.id ? null : req.id))
                        }
                        onContextMenu={(e) => {
                          onOpenContextMenu(e, {
                            subtitle: `${req.code} · ${req.requesterDept}`,
                            title: req.title,
                            quickGroups: [
                              {
                                label: '流转状态',
                                columns: 4,
                                options: (
                                  ['new', 'triaging', 'planned', 'deferred'] as const
                                ).map((st) => ({
                                  id: `req-status-${st}`,
                                  label: REQ_STATUS_META[st].label,
                                  active: req.status === st,
                                  onSelect: () =>
                                    onUpdateRequirement(req.id, { status: st }),
                                })),
                              },
                            ],
                            actions: [
                              {
                                id: 'req-view-detail',
                                label: isSelected ? '收起需求详情' : '查看需求详情',
                                onSelect: () =>
                                  setDetailReqId((prev) =>
                                    prev === req.id ? null : req.id,
                                  ),
                              },
                              {
                                id: 'req-plan-goal',
                                label:
                                  linkedGoals.length > 0
                                    ? '追加规划到目标'
                                    : '规划到团队目标',
                                tone: 'primary',
                                onSelect: () => openPlanModalForReq(req),
                              },
                              {
                                id: 'req-convert-tasks',
                                label:
                                  linkedTasks.length > 0
                                    ? `追加拆解任务 (已转 ${linkedTasks.length})`
                                    : '拆解转为执行任务 (1:N)',
                                tone: 'primary',
                                onSelect: () => setConvertingReqId(req.id),
                              },
                              {
                                id: 'req-go-tasks',
                                label: '前往任务工作台',
                                onSelect: onGoToTasks,
                              },
                              {
                                id: 'req-go-goals',
                                label: '前往目标工作台',
                                onSelect: onGoToGoals,
                              },
                              {
                                id: 'req-delete',
                                label: '删除此原始需求',
                                tone: 'danger',
                                dividerBefore: true,
                                onSelect: () => {
                                  if (detailReqId === req.id) setDetailReqId(null);
                                  onDeleteRequirement(req.id);
                                },
                              },
                            ],
                          });
                        }}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-accent-50/50' : 'hover:bg-background-secondary-default/80'
                        }`}
                      >
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-mono-tabular font-semibold text-text-primary">
                            {req.code}
                          </div>
                          <div className="text-[11px] font-mono-tabular text-text-tertiary mt-0.5">
                            {req.receivedDate.slice(5)}
                            {req.expectedDueDate ? ` → ${req.expectedDueDate}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-text-primary leading-snug">
                            {req.title}
                          </div>
                          <div className="text-[11px] text-text-tertiary line-clamp-1 mt-0.5">
                            {req.rawDescription}
                          </div>
                          <div className="text-[11px] text-text-tertiary mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-text-secondary font-medium">
                              {req.requesterDept}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{req.requesterName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{req.sourceChannel}</span>
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {owner && (
                              <MoleCharacterSvg
                                variant={owner.moleVariant}
                                status="nominal"
                                size={24}
                              />
                            )}
                            <span className="font-medium text-text-primary">
                              {owner?.name ?? '未知'}
                            </span>
                          </div>
                        </td>

                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${req.code} 关联项目`}
                            value={req.projectId ?? ''}
                            onChange={(e) =>
                              onUpdateRequirement(req.id, {
                                projectId: e.target.value || undefined,
                              })
                            }
                            className="max-w-[140px] text-xs text-text-secondary bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none truncate cursor-pointer"
                          >
                            <option value="">暂未归属</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} · {p.name}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${req.code} 优先级`}
                            value={req.priority}
                            onChange={(e) =>
                              onUpdateRequirement(req.id, {
                                priority: e.target.value as TaskPriority,
                              })
                            }
                            className={`text-xs font-medium bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none cursor-pointer ${TASK_PRIORITY_TEXT_COLOR[req.priority]}`}
                          >
                            <option value="高">高</option>
                            <option value="中">中</option>
                            <option value="常规">常规</option>
                          </select>
                        </td>

                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${req.code} 状态`}
                            value={req.status}
                            onChange={(e) =>
                              onUpdateRequirement(req.id, {
                                status: e.target.value as RequirementStatus,
                              })
                            }
                            className={`text-xs font-medium bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none cursor-pointer ${REQ_STATUS_META[req.status].textColor}`}
                          >
                            <option value="new">待评审</option>
                            <option value="triaging">评估中</option>
                            <option value="planned">已规划</option>
                            <option value="deferred">已暂缓</option>
                          </select>
                        </td>

                        <td
                          className="py-3 px-3 align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {linkedGoals.length > 0 || linkedTasks.length > 0 ? (
                            <div className="space-y-1">
                              {linkedGoals.slice(0, 2).map((g) => (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={onGoToGoals}
                                  className="block text-left text-[11px] text-accent-700 hover:text-accent-900 hover:underline truncate max-w-[180px] cursor-pointer"
                                  title={`${GOAL_CADENCE_LABEL[g.cadence]} · ${g.title} (${g.progressPct}%)`}
                                >
                                  {GOAL_CADENCE_LABEL[g.cadence]} · {g.title}
                                </button>
                              ))}
                              {linkedGoals.length > 2 && (
                                <span className="text-[11px] font-mono-tabular text-text-tertiary">
                                  +{linkedGoals.length - 2} 个关联目标
                                </span>
                              )}
                              {linkedTasks.length > 0 && (
                                <button
                                  type="button"
                                  onClick={onGoToTasks}
                                  className="block text-left text-[11px] font-mono-tabular text-state-success-text hover:text-state-success-text hover:underline cursor-pointer"
                                >
                                  已转 {linkedTasks.length} 项任务 →
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-text-tertiary">
                              {proj ? '待拆解规划' : '未关联'}
                            </span>
                          )}
                        </td>

                        <td
                          className="py-3 px-4 align-top text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`convert-req-tasks-${req.id}`}
                              onClick={() => setConvertingReqId(req.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                                linkedTasks.length > 0
                                  ? 'text-state-success-text bg-state-success-base/30 hover:bg-state-success-base/60 border border-state-success-base'
                                  : 'text-text-secondary bg-background-tertiary-default hover:bg-background-secondary-hover'
                              }`}
                            >
                              <ListPlus className="w-3 h-3" />
                              <span>
                                {linkedTasks.length > 0
                                  ? `任务(${linkedTasks.length})`
                                  : '转为任务'}
                              </span>
                            </button>

                            <button
                              type="button"
                              data-testid={`plan-req-${req.id}`}
                              onClick={() => openPlanModalForReq(req)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                                linkedGoals.length > 0
                                  ? 'text-text-secondary bg-background-tertiary-default hover:bg-background-secondary-hover'
                                  : 'text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200'
                              }`}
                            >
                              <Target className="w-3 h-3" />
                              <span>
                                {linkedGoals.length > 0 ? '追加规划' : '规划到目标'}
                              </span>
                            </button>

                            <button
                              type="button"
                              aria-label={`删除需求 ${req.code}`}
                              onClick={() => {
                                if (detailReqId === req.id) setDetailReqId(null);
                                onDeleteRequirement(req.id);
                              }}
                              className="p-1.5 text-text-tertiary hover:text-text-error-primary hover:bg-background-tertiary-error/60 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>

        {/* Side Detail & Planning Trace Drawer */}
        {detailReq && (
          <aside
            className="lg:col-span-4 bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-4"
            data-testid="requirement-detail-panel"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-text-tertiary font-mono-tabular">
                  <span className="font-semibold text-text-primary">{detailReq.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{detailReq.receivedDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className={REQ_STATUS_META[detailReq.status].textColor}>
                    {REQ_STATUS_META[detailReq.status].label}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-text-primary mt-1.5 leading-snug">
                  {detailReq.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailReqId(null)}
                aria-label="关闭需求详情"
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-text-secondary">原始需求原话与背景</div>
              <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg text-xs text-text-secondary leading-relaxed">
                {detailReq.rawDescription}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-text-tertiary">需求提出方</div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {detailReq.requesterDept} · {detailReq.requesterName}
                </div>
              </div>
              <div>
                <div className="text-text-tertiary">来源渠道</div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {detailReq.sourceChannel}
                </div>
              </div>
              <div>
                <div className="text-text-tertiary">登记 / 承接人</div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {memberMap.get(detailReq.ownerMemberId)?.name ?? '未知成员'}
                </div>
              </div>
              <div>
                <div className="text-text-tertiary">期望交付</div>
                <div className="mt-0.5 font-mono-tabular font-medium text-text-primary">
                  {detailReq.expectedDueDate || '待定'}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-secondary">
                评估备注与拆解思路
              </label>
              <textarea
                rows={2}
                value={detailReq.notes ?? ''}
                onChange={(e) =>
                  onUpdateRequirement(detailReq.id, { notes: e.target.value })
                }
                placeholder="补充评审结论、工时预估或协同依赖..."
                className="w-full px-3 py-2 text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
              />
            </div>

            {/* Linked Goals Section */}
            <div className="pt-3 border-t border-separator-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">
                  已规划关联目标 ({detailReq.plannedGoalIds.length})
                </span>
                <button
                  type="button"
                  onClick={() => openPlanModalForReq(detailReq)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>规划到目标</span>
                </button>
              </div>

              {detailReq.plannedGoalIds.length === 0 ? (
                <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg text-xs text-text-tertiary flex items-center justify-between gap-2">
                  <span>尚未拆解至周目标、月目标或试用期目标</span>
                  <button
                    type="button"
                    onClick={() => openPlanModalForReq(detailReq)}
                    className="px-2.5 py-1 text-[11px] font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer shrink-0"
                  >
                    立即规划
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {detailReq.plannedGoalIds.map((gid) => {
                    const g = goalMap.get(gid);
                    if (!g) return null;
                    return (
                      <div
                        key={g.id}
                        className="p-3 border border-border-button-default rounded-lg space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-text-tertiary">
                          <span className="font-medium text-text-secondary">
                            {GOAL_CADENCE_LABEL[g.cadence]} · {g.periodLabel}
                          </span>
                          <span className="font-mono-tabular font-semibold text-accent-700">
                            {g.progressPct}%
                          </span>
                        </div>
                        <div className="text-xs font-medium text-text-primary leading-snug">
                          {g.title}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-text-tertiary">
                          <span>截止 {g.dueDate}</span>
                          <button
                            type="button"
                            onClick={onGoToGoals}
                            className="inline-flex items-center gap-0.5 text-accent-600 hover:underline cursor-pointer"
                          >
                            <span>去目标表查看</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Linked Tasks Section (1:N) */}
            {(() => {
              const drawerTasks = tasksByReqId.get(detailReq.id) ?? [];
              return (
                <div className="pt-3 border-t border-separator-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      已转化执行任务 ({drawerTasks.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setConvertingReqId(detailReq.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent-600 hover:text-accent-700 cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      <span>拆解转为任务 (1:N)</span>
                    </button>
                  </div>

                  {drawerTasks.length === 0 ? (
                    <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg text-xs text-text-tertiary flex items-center justify-between gap-2">
                      <span>可将该需求拆解为调研、产品、coding 等多项任务</span>
                      <button
                        type="button"
                        onClick={() => setConvertingReqId(detailReq.id)}
                        className="px-2.5 py-1 text-[11px] font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-md cursor-pointer shrink-0"
                      >
                        转为任务
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {drawerTasks.map((t) => {
                        const tType = inferTaskType(t);
                        const tStatus = inferTaskStatus(t);
                        const assigneeName =
                          memberMap.get(t.assigneeId)?.name ?? '未指派';
                        return (
                          <div
                            key={t.id}
                            className="p-2.5 border border-border-button-default rounded-lg space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={`font-medium ${TASK_TYPE_META[tType].textColor}`}
                              >
                                {TASK_TYPE_META[tType].label}
                              </span>
                              <span
                                className={`font-medium ${TASK_STATUS_META[tStatus].textColor}`}
                              >
                                {TASK_STATUS_META[tStatus].label}
                              </span>
                            </div>
                            <div className="text-xs font-medium text-text-primary leading-snug">
                              {t.title}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-text-tertiary">
                              <span className="font-mono-tabular">
                                {assigneeName} · {t.hours}h · {t.progress}%
                              </span>
                              <button
                                type="button"
                                onClick={onGoToTasks}
                                className="inline-flex items-center gap-0.5 text-accent-600 hover:underline cursor-pointer"
                              >
                                <span>任务台</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </aside>
        )}
      </div>

      {/* Add Raw Requirement Modal */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-req-modal-title"
        >
          <div className="bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 id="add-req-modal-title" className="text-base font-semibold text-text-primary">
                  登记原始需求
                </h3>
                <p className="mt-0.5 text-xs text-text-tertiary">
                  以原始需求原话 / 业务上下文为主体；标题由 AI 在提交时总结，AI 不可用时取完整的第一句话
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReqError(null);
                  setIsAddModalOpen(false);
                }}
                disabled={reqSubmitting}
                aria-label="关闭登记弹窗"
                className="p-1.5 text-text-tertiary hover:text-text-secondary rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitAddRequirement}
              aria-busy={reqSubmitting}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="p-5 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)] text-xs">
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label
                      htmlFor="requirement-markdown-editor"
                      className="block text-xs font-medium text-text-secondary"
                    >
                      原始需求原话 / 业务上下文（Markdown，必填）
                    </label>
                    <div
                      data-color-mode="light"
                      className="fde-md-editor min-h-80 min-w-0 flex-1 overflow-hidden rounded-lg"
                    >
                      <MDEditor
                        value={formRawDesc}
                        onChange={(value) => setFormRawDesc(value ?? '')}
                        textareaProps={{
                          id: 'requirement-markdown-editor',
                          name: 'rawDescription',
                          required: true,
                          'aria-label': '原始需求原话或业务上下文',
                          placeholder: '直接粘贴客户原话、群聊截图转写、访谈纪要或痛点场景描述...',
                        }}
                        preview="edit"
                        height={440}
                        visibleDragbar={false}
                      />
                    </div>
                    <p className="text-[11px] font-normal text-text-tertiary">
                      这里的内容是需求主体；记录最小必要事实即可，其他字段可作为辅助信息后补。
                    </p>
                    {reqError && (
                      <div
                        role="alert"
                        data-testid="add-requirement-error"
                        className="rounded-md border border-border-error-default/50 bg-background-tertiary-error/40 px-2.5 py-2 text-[11px] leading-relaxed text-text-error-primary"
                      >
                        {reqError}
                      </div>
                    )}
                  </div>
                </div>

                <aside className="min-w-0 rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-text-primary">辅助信息</h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">提出部门</label>
                      <input
                        type="text"
                        value={formReqDept}
                        onChange={(e) => setFormReqDept(e.target.value)}
                        placeholder="如：海外拓展部"
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">提出人</label>
                      <input
                        type="text"
                        value={formReqName}
                        onChange={(e) => setFormReqName(e.target.value)}
                        placeholder="如：陈总 / 王经理"
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">来源渠道</label>
                      <select
                        value={formChannel}
                        onChange={(e) =>
                          setFormChannel(e.target.value as RequirementSourceChannel)
                        }
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        {REQ_SOURCE_CHANNELS.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        登记 / 承接成员
                      </label>
                      <select
                        value={formOwnerId}
                        onChange={(e) => setFormOwnerId(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} · {m.role}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        关联矿区项目
                      </label>
                      <select
                        value={formProjectId}
                        onChange={(e) => setFormProjectId(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <option value="">暂未归属项目</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">优先级</label>
                      <select
                        value={formPriority}
                        onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <option value="高">高</option>
                        <option value="中">中</option>
                        <option value="常规">常规</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium text-text-secondary mb-1">
                          收到 / 登记日期
                        </label>
                        <div className="relative">
                          <Calendar className="w-3.5 h-3.5 text-text-tertiary absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="date"
                            value={formReceivedDate}
                            onChange={(e) => setFormReceivedDate(e.target.value)}
                            className="w-full pl-8 pr-2 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-medium text-text-secondary mb-1">
                          期望交付日期
                        </label>
                        <input
                          type="text"
                          value={formExpectedDue}
                          onChange={(e) => setFormExpectedDue(e.target.value)}
                          placeholder="如：12-18"
                          className="w-full px-2 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        初步评估备注（可选）
                      </label>
                      <input
                        type="text"
                        value={formNotes}
                        onChange={(e) => setFormNotes(e.target.value)}
                        placeholder="预估工时、排期冲突或依赖说明..."
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2 text-text-secondary cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={planImmediately}
                      onChange={(e) => setPlanImmediately(e.target.checked)}
                      className="mt-0.5 rounded border-border-button-hover text-accent-600"
                    />
                    <span>保存后立即进入「规划到目标」流程</span>
                  </label>
                </aside>
              </div>

              <div className="px-5 py-3.5 border-t border-border-button-default flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setReqError(null);
                    setIsAddModalOpen(false);
                  }}
                  disabled={reqSubmitting}
                  className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={reqSubmitting}
                  data-testid="submit-add-requirement-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {reqSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{reqSubmitting ? 'AI 总结标题中...' : '确认登记需求'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plan Requirement Into Goals Modal */}
      {planningReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-req-modal-title"
        >
          <div className="bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3">
              <div>
                <h3 id="plan-req-modal-title" className="text-base font-semibold text-text-primary">
                  将需求规划到目标中
                </h3>
                <p className="text-xs text-text-tertiary mt-0.5 font-mono-tabular">
                  {planningReq.code} · {planningReq.requesterDept} · {planningReq.requesterName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlanningReqId(null)}
                aria-label="关闭规划弹窗"
                className="p-1.5 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmPlan}
              className="p-5 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              {/* Source Requirement Context */}
              <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg space-y-1">
                <div className="font-semibold text-text-primary">{planningReq.title}</div>
                <div className="text-text-secondary leading-relaxed">
                  {planningReq.rawDescription}
                </div>
              </div>

              {/* Mode Switcher */}
              <div
                className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg w-fit"
                role="tablist"
                aria-label="规划方式选择"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={planMode === 'new'}
                  onClick={() => setPlanMode('new')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    planMode === 'new'
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Target className="w-3.5 h-3.5 text-accent-600" />
                  <span>新建目标并关联</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={planMode === 'existing'}
                  onClick={() => setPlanMode('existing')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    planMode === 'existing'
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5 text-state-success-text" />
                  <span>归入已有目标（追加拆解项）</span>
                </button>
              </div>

              {planMode === 'new' ? (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        目标周期
                      </label>
                      <select
                        value={goalCadence}
                        onChange={(e) => {
                          const nextCadence = e.target.value as GoalCadence;
                          setGoalCadence(nextCadence);
                          setGoalPeriodKey(getPeriodOptions(nextCadence)[0].key);
                          setGoalDueDate(getDefaultDueDate(nextCadence));
                        }}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <option value="weekly">周目标</option>
                        <option value="monthly">月目标</option>
                        <option value="probation">试用期</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        目标时间段
                      </label>
                      <select
                        value={goalPeriodKey}
                        onChange={(e) => setGoalPeriodKey(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        {getPeriodOptions(goalCadence).map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-text-secondary mb-1">
                      核心工作目标内容 <span className="text-text-error-primary">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={goalTitle}
                      onChange={(e) => setGoalTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-text-secondary mb-1">
                      量化验收标准
                    </label>
                    <input
                      type="text"
                      value={goalTargetLabel}
                      onChange={(e) => setGoalTargetLabel(e.target.value)}
                      className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">主责人</label>
                      <select
                        value={goalOwnerComposite}
                        onChange={(e) => setGoalOwnerComposite(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <optgroup label="人类 FDE">
                          {members.map((m) => (
                            <option key={m.id} value={`member::${m.id}`}>
                              {m.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="AI 员工">
                          {aiAgents.map((a) => (
                            <option key={a.id} value={`agent::${a.id}`}>
                              {a.name} (AI)
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        关联矿区项目
                      </label>
                      <select
                        value={goalProjectId}
                        onChange={(e) => setGoalProjectId(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <option value="">全局 / 跨区目标</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-text-secondary mb-1">
                          优先级
                        </label>
                        <select
                          value={goalPriority}
                          onChange={(e) => setGoalPriority(e.target.value as TaskPriority)}
                          className="w-full px-2 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                        >
                          <option value="高">高</option>
                          <option value="中">中</option>
                          <option value="常规">常规</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-text-secondary mb-1">
                          截止
                        </label>
                        <input
                          type="text"
                          value={goalDueDate}
                          onChange={(e) => setGoalDueDate(e.target.value)}
                          className="w-full px-2 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                        />
                      </div>
                    </div>
                  </div>

                  {goalCadence === 'weekly' && (
                    <div>
                      <label className="block font-medium text-text-secondary mb-1">
                        承接月度核心目标（可选）
                      </label>
                      <select
                        value={goalParentMonthlyId}
                        onChange={(e) => setGoalParentMonthlyId(e.target.value)}
                        className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
                      >
                        <option value="">不绑定上游月目标</option>
                        {monthlyGoals.map((mg) => (
                          <option key={mg.id} value={mg.id}>
                            {mg.periodLabel} · {mg.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Key Results Breakdown */}
                  <div className="space-y-2 pt-1">
                    <label className="block font-medium text-text-secondary">
                      拆解子任务 / KR ({goalKrDrafts.length})
                    </label>
                    <div className="space-y-1.5">
                      {goalKrDrafts.map((kr, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={kr}
                            onChange={(e) =>
                              setGoalKrDrafts((prev) =>
                                prev.map((item, i) => (i === idx ? e.target.value : item)),
                              )
                            }
                            className="flex-1 px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setGoalKrDrafts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="移除拆解项"
                            className="p-1.5 text-text-tertiary hover:text-text-error-primary rounded cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newKrInput}
                        onChange={(e) => setNewKrInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDraftKr();
                          }
                        }}
                        placeholder="添加一条拆解子任务..."
                        className="flex-1 px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      />
                      <button
                        type="button"
                        onClick={handleAddDraftKr}
                        className="px-3 py-1.5 font-medium text-text-secondary bg-background-tertiary-default hover:bg-background-secondary-hover rounded-lg cursor-pointer"
                      >
                        添加
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={existingGoalSearch}
                      onChange={(e) => setExistingGoalSearch(e.target.value)}
                      placeholder="搜索已有周目标、月目标或试用期目标..."
                      className="w-full pl-8 pr-3 py-2 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto border border-border-button-default rounded-lg divide-y divide-separator-border">
                    {filteredExistingGoals.map((g) => {
                      const active = selectedExistingGoalId === g.id;
                      const alreadyLinked = planningReq.plannedGoalIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedExistingGoalId(g.id)}
                          className={`w-full text-left p-3 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                            active ? 'bg-accent-50/70' : 'hover:bg-background-secondary-default'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px] text-text-tertiary">
                              <span className="font-semibold text-text-secondary">
                                {GOAL_CADENCE_LABEL[g.cadence]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{g.periodLabel}</span>
                              {alreadyLinked && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-state-success-text font-medium">已关联</span>
                                </>
                              )}
                            </div>
                            <div className="font-medium text-text-primary mt-0.5 leading-snug">
                              {g.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-[11px] text-text-secondary">
                              {g.progressPct}%
                            </span>
                            {active && (
                              <CheckCircle2 className="w-4 h-4 text-accent-600" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg space-y-2">
                    <label className="flex items-center gap-2 text-text-primary font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={appendKrChecked}
                        onChange={(e) => setAppendKrChecked(e.target.checked)}
                        className="rounded border-border-button-hover text-accent-600"
                      />
                      <span>将该需求作为一条拆解子任务 (KR) 写入所选目标</span>
                    </label>
                    {appendKrChecked && (
                      <input
                        type="text"
                        value={appendKrTitle}
                        onChange={(e) => setAppendKrTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      />
                    )}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-border-button-default flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPlanningReqId(null)}
                  className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="confirm-plan-requirement-btn"
                  disabled={
                    planMode === 'new' ? !goalTitle.trim() : !selectedExistingGoalId
                  }
                  className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 disabled:bg-background-tertiary-hover rounded-lg cursor-pointer"
                >
                  {planMode === 'new' ? '生成目标并完成规划' : '确认关联到该目标'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConvertRequirementToTasksModal
        isOpen={Boolean(convertingReqId)}
        onClose={() => setConvertingReqId(null)}
        requirements={requirements}
        initialRequirementId={convertingReqId}
        members={members}
        projects={projects}
        goals={goals}
        onConvert={(reqId, newTasks, markPlanned) => {
          onConvertRequirementToTasks(reqId, newTasks, markPlanned);
          setConvertingReqId(null);
        }}
      />
    </div>
  );
}
