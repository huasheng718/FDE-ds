import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckSquare,
  Columns3,
  Edit3,
  FolderKanban,
  Inbox,
  List,
  ListPlus,
  Plus,
  Target,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import { InputBase } from '@/components/base/input/input';
import {
  FdeMember,
  FdeProject,
  FdeTask,
  OpenGlobalContextMenuFn,
  RawRequirement,
  TaskPriority,
  TaskType,
  TaskWorkStatus,
  WorkGoal,
} from '../types/fde';
import {
  NewTaskPayload,
  inferTaskStatus,
  inferTaskType,
} from '../utils/taskHelpers';
import {
  TASK_PRIORITY_TEXT_COLOR,
  TASK_STATUS_META,
  TASK_TYPES,
  TASK_TYPE_META,
} from '../config/enums';
import { ConvertRequirementToTasksModal } from './ConvertRequirementToTasksModal';
import { MoleCharacterSvg } from './MoleCharacterSvg';
import { EnrichedTask, TaskKanbanBoard } from './TaskKanbanBoard';

interface TasksWorkbenchViewProps {
  tasks: FdeTask[];
  members: FdeMember[];
  projects: FdeProject[];
  goals: WorkGoal[];
  requirements: RawRequirement[];
  onAddTask: (payload: NewTaskPayload) => void;
  onUpdateTask: (taskId: string, patch: Partial<FdeTask>) => void;
  onDeleteTask: (taskId: string) => void;
  onConvertRequirementToTasks: (
    reqId: string,
    tasks: NewTaskPayload[],
    markRequirementPlanned: boolean,
  ) => void;
  onOpenDispatch: (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => void;
  onGoToRequirements: () => void;
  onGoToGoals: () => void;
  onGoToProjects: () => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

export function TasksWorkbenchView({
  tasks,
  members,
  projects,
  goals,
  requirements,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onConvertRequirementToTasks,
  onOpenDispatch,
  onGoToRequirements,
  onGoToGoals,
  onGoToProjects,
  onOpenContextMenu,
}: TasksWorkbenchViewProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [typeFilter, setTypeFilter] = useState<'all' | TaskType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskWorkStatus>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [convertModalOpen, setConvertModalOpen] = useState(false);

  const handleChangeViewMode = (mode: 'kanban' | 'table') => {
    setViewMode(mode);
    if (mode === 'kanban' && statusFilter !== 'all') {
      setStatusFilter('all');
    }
  };

  // Create / Edit Task Modal state
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formTaskType, setFormTaskType] = useState<TaskType>('coding');
  const [formStatus, setFormStatus] = useState<TaskWorkStatus>('todo');
  const [formAssigneeId, setFormAssigneeId] = useState<string>('');
  const [formHours, setFormHours] = useState(8);
  const [formPriority, setFormPriority] = useState<TaskPriority>('中');
  const [formProgress, setFormProgress] = useState(0);
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formGoalId, setFormGoalId] = useState<string>('');
  const [formReqId, setFormReqId] = useState<string>('');
  const [formDueDate, setFormDueDate] = useState('12-18');
  const [formDesc, setFormDesc] = useState('');
  const [formBlockerNote, setFormBlockerNote] = useState('');

  const activeMembers = useMemo(
    () => members.filter((m) => m.employmentStatus !== 'resigned'),
    [members],
  );
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const reqMap = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);

  const enrichedTasks = useMemo(
    () =>
      tasks.map((t) => ({
        ...t,
        resolvedType: inferTaskType(t),
        resolvedStatus: inferTaskStatus(t),
      })),
    [tasks],
  );

  const summaryStats = useMemo(() => {
    const total = enrichedTasks.length;
    const totalHours = enrichedTasks.reduce((s, t) => s + t.hours, 0);
    const inProgress = enrichedTasks.filter((t) => t.resolvedStatus === 'in_progress').length;
    const todo = enrichedTasks.filter((t) => t.resolvedStatus === 'todo').length;
    const blocked = enrichedTasks.filter((t) => t.resolvedStatus === 'blocked').length;
    const highPriority = enrichedTasks.filter((t) => t.priority === '高').length;
    const linkedProjects = enrichedTasks.filter((t) => Boolean(t.projectId)).length;
    const linkedGoals = enrichedTasks.filter((t) => Boolean(t.goalId)).length;
    const fromRequirements = enrichedTasks.filter((t) => Boolean(t.sourceRequirementId)).length;

    const typeCounts: Record<TaskType, number> = {
      调研: 0,
      产品: 0,
      coding: 0,
      汇报: 0,
      开会: 0,
      学习: 0,
    };
    enrichedTasks.forEach((t) => {
      typeCounts[t.resolvedType] += 1;
    });

    return {
      total,
      totalHours,
      inProgress,
      todo,
      blocked,
      highPriority,
      linkedProjects,
      linkedGoals,
      fromRequirements,
      typeCounts,
    };
  }, [enrichedTasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedTasks.filter((t) => {
      if (typeFilter !== 'all' && t.resolvedType !== typeFilter) return false;
      if (statusFilter !== 'all' && t.resolvedStatus !== statusFilter) return false;
      if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
      if (projectFilter !== 'all') {
        if (projectFilter === '__none__' && t.projectId) return false;
        if (projectFilter !== '__none__' && t.projectId !== projectFilter) return false;
      }
      if (goalFilter !== 'all') {
        if (goalFilter === '__none__' && t.goalId) return false;
        if (goalFilter !== '__none__' && t.goalId !== goalFilter) return false;
      }
      if (!q) return true;
      const ownerName = memberMap.get(t.assigneeId)?.name ?? '';
      const projName = t.projectId ? projectMap.get(t.projectId)?.name ?? '' : '';
      const goalTitle = t.goalId ? goalMap.get(t.goalId)?.title ?? '' : '';
      const reqCode = t.sourceRequirementCode ?? '';
      return (
        t.title.toLowerCase().includes(q) ||
        t.resolvedType.toLowerCase().includes(q) ||
        ownerName.toLowerCase().includes(q) ||
        projName.toLowerCase().includes(q) ||
        goalTitle.toLowerCase().includes(q) ||
        reqCode.toLowerCase().includes(q)
      );
    });
  }, [
    enrichedTasks,
    typeFilter,
    statusFilter,
    assigneeFilter,
    projectFilter,
    goalFilter,
    searchQuery,
    memberMap,
    projectMap,
    goalMap,
  ]);

  const detailTask = useMemo(
    () => (detailTaskId ? enrichedTasks.find((t) => t.id === detailTaskId) ?? null : null),
    [enrichedTasks, detailTaskId],
  );

  const openCreateModal = (initialStatus: TaskWorkStatus = 'todo') => {
    setEditingTaskId(null);
    setFormTitle('');
    setFormTaskType(typeFilter === 'all' ? 'coding' : typeFilter);
    setFormStatus(initialStatus);
    setFormAssigneeId(activeMembers[0]?.id ?? members[0]?.id ?? '');
    setFormHours(8);
    setFormPriority('中');
    setFormProgress(
      initialStatus === 'done'
        ? 100
        : initialStatus === 'in_progress'
        ? 30
        : initialStatus === 'blocked'
        ? 15
        : 0,
    );
    setFormProjectId(projects[0]?.id ?? '');
    setFormGoalId('');
    setFormReqId('');
    setFormDueDate('12-18');
    setFormDesc('');
    setFormBlockerNote('');
    setEditorModalOpen(true);
  };

  const handleMoveTaskStatus = (
    task: EnrichedTask,
    nextStatus: TaskWorkStatus,
  ) => {
    const nextProgress =
      nextStatus === 'done'
        ? 100
        : nextStatus === 'todo'
        ? 0
        : nextStatus === 'blocked'
        ? task.progress === 0
          ? 15
          : task.progress >= 100
          ? 85
          : task.progress
        : task.progress <= 0 || task.progress >= 100
        ? 35
        : task.progress;

    onUpdateTask(task.id, {
      status: nextStatus,
      isBottleneck: nextStatus === 'blocked',
      progress: nextProgress,
      blockerNote:
        nextStatus === 'blocked'
          ? task.blockerNote || '看板拖拽标记阻塞，待协调推进'
          : undefined,
    });
  };

  const openEditModal = (task: (typeof enrichedTasks)[number]) => {
    setEditingTaskId(task.id);
    setFormTitle(task.title);
    setFormTaskType(task.resolvedType);
    setFormStatus(task.resolvedStatus);
    setFormAssigneeId(task.assigneeId);
    setFormHours(task.hours);
    setFormPriority(task.priority);
    setFormProgress(task.progress);
    setFormProjectId(task.projectId ?? '');
    setFormGoalId(task.goalId ?? '');
    setFormReqId(task.sourceRequirementId ?? '');
    setFormDueDate(task.dueDate ?? '');
    setFormDesc(task.description ?? '');
    setFormBlockerNote(task.blockerNote ?? '');
    setEditorModalOpen(true);
  };

  const handleSaveTaskModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formAssigneeId) return;
    const linkedReq = formReqId ? reqMap.get(formReqId) : undefined;
    const isBlocked = formStatus === 'blocked';
    const nextProgress =
      formStatus === 'done'
        ? 100
        : formStatus === 'todo'
        ? 0
        : Math.max(5, Math.min(99, Number(formProgress) || 20));

    if (editingTaskId) {
      onUpdateTask(editingTaskId, {
        title: formTitle.trim(),
        taskType: formTaskType,
        status: formStatus,
        assigneeId: formAssigneeId,
        hours: Math.max(1, Math.min(80, Number(formHours) || 4)),
        priority: formPriority,
        progress: nextProgress,
        projectId: formProjectId,
        goalId: formGoalId || undefined,
        sourceRequirementId: formReqId || undefined,
        sourceRequirementCode: linkedReq?.code,
        dueDate: formDueDate.trim() || undefined,
        description: formDesc.trim() || undefined,
        isBottleneck: isBlocked,
        blockerNote: isBlocked ? formBlockerNote.trim() || '任务存在阻塞待协调' : undefined,
      });
    } else {
      onAddTask({
        title: formTitle.trim(),
        taskType: formTaskType,
        status: formStatus,
        assigneeId: formAssigneeId,
        hours: Math.max(1, Math.min(80, Number(formHours) || 4)),
        priority: formPriority,
        progress: nextProgress,
        projectId: formProjectId,
        goalId: formGoalId || undefined,
        sourceRequirementId: formReqId || undefined,
        sourceRequirementCode: linkedReq?.code,
        dueDate: formDueDate.trim() || undefined,
        description: formDesc.trim() || undefined,
        isBottleneck: isBlocked,
        blockerNote: isBlocked ? formBlockerNote.trim() || '任务存在阻塞待协调' : undefined,
      });
    }
    setEditorModalOpen(false);
  };

  return (
    <div className="space-y-4" data-testid="tasks-workbench-view">
      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">任务台账总量</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.total} 项
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              排期 {summaryStats.totalHours}h
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">处理中 / 待处理</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-accent-700">
              {summaryStats.inProgress} 项
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              待处理 {summaryStats.todo}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">阻塞与高优任务</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold font-mono-tabular ${
                summaryStats.blocked > 0 ? 'text-text-error-primary' : 'text-state-success-text'
              }`}
            >
              {summaryStats.blocked} 项
            </span>
            <span className="text-xs font-mono-tabular text-status-yellow-text">
              高优 {summaryStats.highPriority}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">项目与目标关联</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {summaryStats.linkedGoals} 目标
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              项目 {summaryStats.linkedProjects} · 需求转化 {summaryStats.fromRequirements}
            </span>
          </div>
        </div>
      </div>

      {/* Type Tabs + Filters + CTAs */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
            role="tablist"
            aria-label="任务类型筛选"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === 'all'}
              data-task-type-tab="all"
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-background-primary-default text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              全部类型 ({summaryStats.total})
            </button>
            {TASK_TYPES.map((tType) => (
              <button
                key={tType}
                type="button"
                role="tab"
                aria-selected={typeFilter === tType}
                data-task-type-tab={tType}
                onClick={() => setTypeFilter(tType)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tType
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tType} ({summaryStats.typeCounts[tType]})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center p-0.5 bg-background-tertiary-default border border-border-button-default rounded-lg"
              role="group"
              aria-label="任务视图模式切换"
              data-testid="tasks-view-mode-switcher"
            >
              <button
                type="button"
                data-testid="tasks-mode-kanban-btn"
                aria-pressed={viewMode === 'kanban'}
                onClick={() => handleChangeViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5 text-accent-600" />
                <span>看板</span>
              </button>
              <button
                type="button"
                data-testid="tasks-mode-table-btn"
                aria-pressed={viewMode === 'table'}
                onClick={() => handleChangeViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <List className="w-3.5 h-3.5 text-text-secondary" />
                <span>列表</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="open-convert-req-to-tasks-btn"
              onClick={() => setConvertModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ListPlus className="w-3.5 h-3.5 text-accent-600" />
              <span>从需求转化 (1:N)</span>
            </button>
            <button
              type="button"
              data-testid="open-add-task-btn"
              onClick={() => openCreateModal('todo')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建任务</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-separator-border">
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'table' && (
              <select
                aria-label="按任务状态筛选"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | TaskWorkStatus)
                }
                className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
              >
                <option value="all">全部状态</option>
                <option value="todo">待处理</option>
                <option value="in_progress">处理中</option>
                <option value="blocked">已阻塞</option>
                <option value="done">已完成</option>
              </select>
            )}

            <select
              aria-label="按负责人筛选任务"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="all">全部负责人</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.employmentStatus === 'resigned' ? ' (离职)' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="按关联项目筛选任务"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer max-w-[180px]"
            >
              <option value="all">全部关联项目</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
              <option value="__none__">暂未关联项目</option>
            </select>

            <select
              aria-label="按关联目标筛选任务"
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer max-w-[200px]"
            >
              <option value="all">全部关联目标</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.periodLabel}] {g.title}
                </option>
              ))}
              <option value="__none__">暂未关联目标</option>
            </select>
          </div>

          <InputBase
            type="text"
            size="small"
            aria-label="搜索任务"
            leadingIcon={Search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索任务标题、需求编号、项目..."
            fieldClassName="w-56"
          />
        </div>
      </div>

      {/* Main Task Board / Table + Optional Detail Drawer */}
      <div
        className={`grid gap-4 ${
          detailTask ? 'lg:grid-cols-12 items-start' : 'grid-cols-1'
        }`}
      >
        <div
          className={
            viewMode === 'kanban'
              ? detailTask
                ? 'lg:col-span-8 space-y-3'
                : 'space-y-3'
              : `bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden ${
                  detailTask ? 'lg:col-span-8' : ''
                }`
          }
        >
          <div
            className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
              viewMode === 'kanban'
                ? 'bg-background-primary-default border border-border-button-default rounded-xl'
                : 'border-b border-border-button-default'
            }`}
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              {viewMode === 'kanban' ? (
                <Columns3 className="w-4 h-4 text-accent-600" />
              ) : (
                <CheckSquare className="w-4 h-4 text-accent-600" />
              )}
              <h2 className="text-sm font-semibold text-text-primary">
                {viewMode === 'kanban'
                  ? 'FDE 任务流状态看板'
                  : 'FDE 任务执行与关联台账'}
              </h2>
              <span className="text-xs font-mono-tabular text-text-tertiary">
                {filteredTasks.length} 项
              </span>
              {viewMode === 'kanban' && (
                <span className="text-[11px] text-text-tertiary hidden sm:inline">
                  · 拖拽卡片即可在待处理、处理中、已阻塞、已完成之间流转
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={onGoToRequirements}
                className="text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
              >
                需求池
              </button>
              <button
                type="button"
                onClick={onGoToProjects}
                className="text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
              >
                项目矩阵
              </button>
              <button
                type="button"
                onClick={onGoToGoals}
                className="text-text-secondary hover:text-accent-600 cursor-pointer whitespace-nowrap"
              >
                目标画布
              </button>
            </div>
          </div>

          {viewMode === 'kanban' ? (
            <TaskKanbanBoard
              tasks={filteredTasks}
              memberMap={memberMap}
              projectMap={projectMap}
              goalMap={goalMap}
              selectedTaskId={detailTask?.id ?? null}
              hasDetailDrawer={Boolean(detailTask)}
              onSelectTask={(id) =>
                setDetailTaskId((prev) => (prev === id ? null : id))
              }
              onMoveTaskStatus={handleMoveTaskStatus}
              onUpdateTask={onUpdateTask}
              onEditTask={openEditModal}
              onDeleteTask={(taskId) => {
                if (detailTaskId === taskId) setDetailTaskId(null);
                onDeleteTask(taskId);
              }}
              onCreateTaskInStatus={(st) => openCreateModal(st)}
              onOpenDispatch={onOpenDispatch}
              onOpenContextMenu={onOpenContextMenu}
            />
          ) : filteredTasks.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-xs text-text-tertiary">
                当前筛选条件下暂无任务，可直接新建或从原始需求转化
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setConvertModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>从需求转化 (1:N)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateModal('todo')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新建任务</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-button-default bg-background-secondary-default/70 text-[11px] font-medium text-text-tertiary">
                    <th className="py-2.5 px-4 whitespace-nowrap">类型</th>
                    <th className="py-2.5 px-3 min-w-[220px]">任务名称与来源</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">负责人</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">关联项目</th>
                    <th className="py-2.5 px-3 min-w-[170px]">关联目标</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">工时 / 优</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">状态与进度</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border text-xs">
                  {filteredTasks.map((task) => {
                    const owner = memberMap.get(task.assigneeId);
                    const isSelected = detailTask?.id === task.id;
                    const typeMeta = TASK_TYPE_META[task.resolvedType];
                    const statusMeta = TASK_STATUS_META[task.resolvedStatus];
                    return (
                      <tr
                        key={task.id}
                        data-task-id={task.id}
                        data-task-type={task.resolvedType}
                        onClick={() =>
                          setDetailTaskId((prev) => (prev === task.id ? null : task.id))
                        }
                        onContextMenu={(e) => {
                          onOpenContextMenu(e, {
                            subtitle: `${task.resolvedType} · ${owner?.name ?? '未分配'} · ${task.hours}h`,
                            title: task.title,
                            quickGroups: [
                              {
                                label: '任务状态',
                                columns: 4,
                                options: (
                                  ['todo', 'in_progress', 'blocked', 'done'] as const
                                ).map((st) => ({
                                  id: `task-status-${st}`,
                                  label: TASK_STATUS_META[st].label,
                                  active: task.resolvedStatus === st,
                                  onSelect: () => handleMoveTaskStatus(task, st),
                                })),
                              },
                              {
                                label: '任务类型',
                                columns: 3,
                                options: TASK_TYPES.map((tp) => ({
                                  id: `task-type-${tp}`,
                                  label: tp,
                                  active: task.resolvedType === tp,
                                  onSelect: () =>
                                    onUpdateTask(task.id, { taskType: tp }),
                                })),
                              },
                            ],
                            actions: [
                              {
                                id: 'task-edit',
                                label: '编辑任务详情与关联',
                                tone: 'primary',
                                onSelect: () => openEditModal(task),
                              },
                              {
                                id: 'task-dispatch',
                                label: '跨区调度转派',
                                onSelect: () =>
                                  onOpenDispatch({
                                    taskId: task.id,
                                    reason: `任务工作台转派「${task.title}」`,
                                  }),
                              },
                              {
                                id: 'task-delete',
                                label: '删除此任务',
                                tone: 'danger',
                                dividerBefore: true,
                                onSelect: () => {
                                  if (detailTaskId === task.id) setDetailTaskId(null);
                                  onDeleteTask(task.id);
                                },
                              },
                            ],
                          });
                        }}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-accent-50/50' : 'hover:bg-background-secondary-default/80'
                        }`}
                      >
                        {/* Task Type inline select */}
                        <td
                          className="py-3 px-4 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${task.title} 类型`}
                            value={task.resolvedType}
                            onChange={(e) =>
                              onUpdateTask(task.id, {
                                taskType: e.target.value as TaskType,
                              })
                            }
                            className={`text-xs font-semibold bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none cursor-pointer ${typeMeta.textColor}`}
                          >
                            {TASK_TYPES.map((tp) => (
                              <option key={tp} value={tp}>
                                {tp}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Title + Requirement Trace */}
                        <td className="py-3 px-3 align-top">
                          <div className="font-medium text-text-primary leading-snug">
                            {task.title}
                          </div>
                          <div className="text-[11px] text-text-tertiary mt-1 flex flex-wrap items-center gap-1.5 font-mono-tabular">
                            {task.sourceRequirementCode && (
                              <>
                                <span className="text-accent-700 font-medium">
                                  需求 {task.sourceRequirementCode}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>截止 {task.dueDate || '待定'}</span>
                            {task.blockerNote && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-text-error-primary font-sans truncate max-w-[240px]">
                                  {task.blockerNote}
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Assignee inline select */}
                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1.5">
                            {owner && (
                              <MoleCharacterSvg
                                variant={owner.moleVariant}
                                status="nominal"
                                size={22}
                              />
                            )}
                            <select
                              aria-label={`${task.title} 负责人`}
                              value={task.assigneeId}
                              onChange={(e) =>
                                onUpdateTask(task.id, { assigneeId: e.target.value })
                              }
                              className="text-xs font-medium text-text-primary bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1 py-1 focus:outline-none cursor-pointer"
                            >
                              {members
                                .filter(
                                  (m) =>
                                    m.employmentStatus !== 'resigned' ||
                                    m.id === task.assigneeId,
                                )
                                .map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                    {m.employmentStatus === 'resigned' ? '(离)' : ''}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </td>

                        {/* Linked Project inline select */}
                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${task.title} 关联项目`}
                            value={task.projectId ?? ''}
                            onChange={(e) =>
                              onUpdateTask(task.id, { projectId: e.target.value })
                            }
                            className="max-w-[145px] text-xs text-text-secondary bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none truncate cursor-pointer"
                          >
                            <option value="">暂未关联项目</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} · {p.name}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Linked Goal inline select */}
                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${task.title} 关联目标`}
                            value={task.goalId ?? ''}
                            onChange={(e) =>
                              onUpdateTask(task.id, {
                                goalId: e.target.value || undefined,
                              })
                            }
                            className="max-w-[180px] text-xs text-text-secondary bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1.5 py-1 focus:outline-none truncate cursor-pointer"
                          >
                            <option value="">暂未关联目标</option>
                            {goals.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.periodLabel} · {g.title}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Hours + Priority */}
                        <td className="py-3 px-3 align-top whitespace-nowrap font-mono-tabular">
                          <div className="font-semibold text-text-primary">{task.hours}h</div>
                          <div
                            className={`text-[11px] font-sans font-medium ${
                              TASK_PRIORITY_TEXT_COLOR[task.priority]
                            }`}
                          >
                            {task.priority}优
                          </div>
                        </td>

                        {/* Status + Progress */}
                        <td
                          className="py-3 px-3 align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`${task.title} 状态`}
                            value={task.resolvedStatus}
                            onChange={(e) =>
                              handleMoveTaskStatus(
                                task,
                                e.target.value as TaskWorkStatus,
                              )
                            }
                            className={`text-xs font-medium bg-transparent border border-transparent hover:border-border-button-default focus:border-accent-600 rounded px-1 py-0.5 focus:outline-none cursor-pointer ${statusMeta.textColor}`}
                          >
                            <option value="todo">待处理</option>
                            <option value="in_progress">处理中</option>
                            <option value="blocked">已阻塞</option>
                            <option value="done">已完成</option>
                          </select>
                          <div className="mt-1 flex items-center gap-1.5 px-1">
                            <div className="w-16 h-1.5 bg-background-tertiary-default rounded-sm overflow-hidden">
                              <div
                                className={`h-full ${
                                  task.resolvedStatus === 'blocked'
                                    ? 'bg-text-error-primary'
                                    : task.resolvedStatus === 'done'
                                    ? 'bg-state-success-text'
                                    : 'bg-accent-600'
                                }`}
                                style={{ width: `${Math.min(100, task.progress)}%` }}
                              />
                            </div>
                            <span className="font-mono-tabular text-[11px] text-text-tertiary">
                              {task.progress}%
                            </span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td
                          className="py-3 px-4 align-top text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              aria-label={`编辑任务 ${task.title}`}
                              title="编辑任务"
                              className="p-1.5 text-text-tertiary hover:text-accent-600 hover:bg-accent-50 rounded-md cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenDispatch({
                                  taskId: task.id,
                                  reason: `跨区调整任务「${task.title}」`,
                                })
                              }
                              aria-label={`调度任务 ${task.title}`}
                              title="跨区调度"
                              className="p-1.5 text-text-tertiary hover:text-accent-600 hover:bg-accent-50 rounded-md cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (detailTaskId === task.id) setDetailTaskId(null);
                                onDeleteTask(task.id);
                              }}
                              aria-label={`删除任务 ${task.title}`}
                              title="删除任务"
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

        {/* Task Detail Drawer */}
        {detailTask && (
          <aside
            className="lg:col-span-4 bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-4"
            data-testid="task-detail-panel"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-separator-border">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-text-tertiary font-mono-tabular">
                  <span
                    className={`font-semibold font-sans ${
                      TASK_TYPE_META[detailTask.resolvedType].textColor
                    }`}
                  >
                    {detailTask.resolvedType}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={TASK_STATUS_META[detailTask.resolvedStatus].textColor}>
                    {TASK_STATUS_META[detailTask.resolvedStatus].label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{detailTask.hours}h</span>
                </div>
                <h3 className="text-sm font-semibold text-text-primary mt-1.5 leading-snug">
                  {detailTask.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailTaskId(null)}
                aria-label="关闭任务详情"
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="text-text-tertiary">当前状态</div>
              <div className="grid grid-cols-4 gap-1 p-1 bg-background-tertiary-default rounded-lg">
                {(['todo', 'in_progress', 'blocked', 'done'] as const).map(
                  (st) => {
                    const active = detailTask.resolvedStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleMoveTaskStatus(detailTask, st)}
                        className={`py-1 px-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? st === 'blocked'
                              ? 'bg-text-error-primary text-text-white shadow-xs'
                              : st === 'done'
                              ? 'bg-state-success-text text-text-white shadow-xs'
                              : st === 'in_progress'
                              ? 'bg-accent-600 text-text-white shadow-xs'
                              : 'bg-text-primary text-background-primary-default shadow-xs'
                            : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {TASK_STATUS_META[st].label}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-text-secondary">执行进度</span>
                <span className="font-mono-tabular font-semibold text-accent-700">
                  {detailTask.progress}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={detailTask.progress}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  const nextStatus: TaskWorkStatus =
                    pct >= 100
                      ? 'done'
                      : pct === 0
                      ? 'todo'
                      : detailTask.resolvedStatus === 'blocked'
                      ? 'blocked'
                      : 'in_progress';
                  onUpdateTask(detailTask.id, {
                    progress: pct,
                    status: nextStatus,
                    isBottleneck: nextStatus === 'blocked',
                  });
                }}
                className="w-full accent-accent-600 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-text-tertiary">负责人</div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {memberMap.get(detailTask.assigneeId)?.name ?? '未分配'}
                </div>
              </div>
              <div>
                <div className="text-text-tertiary">截止日期</div>
                <div className="mt-0.5 font-mono-tabular font-medium text-text-primary">
                  {detailTask.dueDate || '待定'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-text-tertiary flex items-center gap-1">
                  <FolderKanban className="w-3.5 h-3.5" />
                  <span>关联项目</span>
                </div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {detailTask.projectId
                    ? projectMap.get(detailTask.projectId)?.name ?? '未知项目'
                    : '暂未关联项目'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-text-tertiary flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" />
                  <span>关联目标</span>
                </div>
                <div className="mt-0.5 font-medium text-text-primary">
                  {detailTask.goalId
                    ? goalMap.get(detailTask.goalId)?.title ?? '未知目标'
                    : '暂未关联目标'}
                </div>
              </div>
              {detailTask.sourceRequirementCode && (
                <div className="col-span-2">
                  <div className="text-text-tertiary flex items-center gap-1">
                    <Inbox className="w-3.5 h-3.5" />
                    <span>来源原始需求</span>
                  </div>
                  <div className="mt-0.5 font-medium text-accent-700">
                    {detailTask.sourceRequirementCode} ·{' '}
                    {reqMap.get(detailTask.sourceRequirementId ?? '')?.title ?? ''}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-secondary">
                任务说明与执行备注
              </label>
              <textarea
                rows={3}
                value={detailTask.description ?? ''}
                onChange={(e) =>
                  onUpdateTask(detailTask.id, { description: e.target.value })
                }
                placeholder="补充交付细节、会议纪要要点、学习笔记或联调说明..."
                className="w-full px-3 py-2 text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
              />
            </div>

            <div className="pt-2 border-t border-separator-border flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openEditModal(detailTask)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>完整编辑</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenDispatch({
                    taskId: detailTask.id,
                    reason: `跨区调整任务「${detailTask.title}」`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 border border-accent-200 rounded-lg cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>跨区转派</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Create / Edit Task Modal */}
      {editorModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-editor-modal-title"
        >
          <div
            data-testid="task-editor-modal"
            className="w-full max-w-2xl bg-background-primary-default border border-border-button-default rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3
                  id="task-editor-modal-title"
                  className="text-base font-semibold text-text-primary"
                >
                  {editingTaskId ? '编辑任务信息' : '新建 FDE 任务'}
                </h3>
                <p className="text-xs text-text-tertiary mt-0.5">
                  支持调研、产品、coding、汇报、开会、学习 6 类任务维护，并关联项目、目标与来源需求
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorModalOpen(false)}
                aria-label="关闭任务弹窗"
                className="p-1.5 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTaskModal}
              className="p-5 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              <div>
                <label className="block font-semibold text-text-secondary mb-1">
                  任务标题 <span className="text-text-error-primary">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="例如：完成海外门店税率校验方案设计与评审"
                  className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    任务类型
                  </label>
                  <select
                    value={formTaskType}
                    onChange={(e) => setFormTaskType(e.target.value as TaskType)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    {TASK_TYPES.map((tp) => (
                      <option key={tp} value={tp}>
                        {tp}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    执行状态
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TaskWorkStatus)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    <option value="todo">待处理</option>
                    <option value="in_progress">处理中</option>
                    <option value="blocked">已阻塞</option>
                    <option value="done">已完成</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    负责人
                  </label>
                  <select
                    value={formAssigneeId}
                    onChange={(e) => setFormAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    {members
                      .filter(
                        (m) =>
                          m.employmentStatus !== 'resigned' ||
                          m.id === formAssigneeId,
                      )
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.role}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    预估工时 (h)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={formHours}
                    onChange={(e) => setFormHours(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    优先级
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    <option value="高">高</option>
                    <option value="中">中</option>
                    <option value="常规">常规</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    当前进度 (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formStatus === 'done' ? 100 : formStatus === 'todo' ? 0 : formProgress}
                    onChange={(e) => setFormProgress(Number(e.target.value))}
                    className="w-full px-3 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    截止日期
                  </label>
                  <input
                    type="text"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    placeholder="如：12-18"
                    className="w-full px-3 py-2 font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    关联项目
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    <option value="">暂不关联项目</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-text-secondary mb-1">
                    关联目标
                  </label>
                  <select
                    value={formGoalId}
                    onChange={(e) => setFormGoalId(e.target.value)}
                    className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                  >
                    <option value="">暂不关联目标</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        [{g.periodLabel}] {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-text-secondary mb-1">
                  来源需求（可选）
                </label>
                <select
                  value={formReqId}
                  onChange={(e) => setFormReqId(e.target.value)}
                  className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                >
                  <option value="">直接维护（无来源需求）</option>
                  {requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} · {r.title}
                    </option>
                  ))}
                </select>
              </div>

              {formStatus === 'blocked' && (
                <div>
                  <label className="block font-semibold text-text-destructive mb-1">
                    阻塞说明
                  </label>
                  <input
                    type="text"
                    value={formBlockerNote}
                    onChange={(e) => setFormBlockerNote(e.target.value)}
                    placeholder="填写阻塞原因或所需跨组支持..."
                    className="w-full px-3 py-2 bg-background-tertiary-error/24 border border-border-error-default/50 rounded-lg focus:outline-none focus:border-border-error-default"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-text-secondary mb-1">
                  任务备注 / 交付要点
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="补充任务交付物、参会人员、学习参考资料链接等..."
                  className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                />
              </div>

              <div className="pt-3 border-t border-border-button-default flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditorModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="submit-task-editor-btn"
                  className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
                >
                  {editingTaskId ? '保存修改' : '确认创建任务'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1:N Requirement -> Tasks Conversion Modal */}
      <ConvertRequirementToTasksModal
        isOpen={convertModalOpen}
        onClose={() => setConvertModalOpen(false)}
        requirements={requirements}
        members={members}
        projects={projects}
        goals={goals}
        onConvert={onConvertRequirementToTasks}
      />
    </div>
  );
}
