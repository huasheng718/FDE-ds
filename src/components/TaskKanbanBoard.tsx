import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  Edit3,
  FolderKanban,
  GripVertical,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  FdeMember,
  FdeProject,
  FdeTask,
  OpenGlobalContextMenuFn,
  TaskPriority,
  TaskType,
  TaskWorkStatus,
  WorkGoal,
} from '../types/fde';
import {
  TASK_STATUS_META,
  TASK_TYPES,
  TASK_TYPE_META,
} from '../utils/taskHelpers';
import { MoleCharacterSvg } from './MoleCharacterSvg';

export interface EnrichedTask extends FdeTask {
  resolvedType: TaskType;
  resolvedStatus: TaskWorkStatus;
}

interface KanbanColumnSpec {
  status: TaskWorkStatus;
  title: string;
  accentBarClass: string;
  indicatorClass: string;
  countClass: string;
  dropRingClass: string;
}

export const KANBAN_COLUMNS: KanbanColumnSpec[] = [
  {
    status: 'todo',
    title: '待处理',
    accentBarClass: 'bg-slate-400',
    indicatorClass: 'bg-slate-500',
    countClass: 'text-slate-700',
    dropRingClass: 'border-slate-500 bg-slate-100/80 ring-2 ring-slate-400/35',
  },
  {
    status: 'in_progress',
    title: '处理中',
    accentBarClass: 'bg-blue-600',
    indicatorClass: 'bg-blue-600',
    countClass: 'text-blue-700',
    dropRingClass: 'border-blue-500 bg-blue-50/75 ring-2 ring-blue-500/30',
  },
  {
    status: 'blocked',
    title: '已阻塞',
    accentBarClass: 'bg-red-600',
    indicatorClass: 'bg-red-600',
    countClass: 'text-red-600',
    dropRingClass: 'border-red-500 bg-red-50/75 ring-2 ring-red-500/30',
  },
  {
    status: 'done',
    title: '已完成',
    accentBarClass: 'bg-emerald-600',
    indicatorClass: 'bg-emerald-600',
    countClass: 'text-emerald-700',
    dropRingClass: 'border-emerald-500 bg-emerald-50/75 ring-2 ring-emerald-500/30',
  },
];

const PRIORITY_TEXT_COLOR: Record<TaskPriority, string> = {
  高: 'text-red-600',
  中: 'text-amber-600',
  常规: 'text-slate-500',
};

interface TaskKanbanBoardProps {
  tasks: EnrichedTask[];
  memberMap: Map<string, FdeMember>;
  projectMap: Map<string, FdeProject>;
  goalMap: Map<string, WorkGoal>;
  selectedTaskId: string | null;
  hasDetailDrawer: boolean;
  onSelectTask: (taskId: string) => void;
  onMoveTaskStatus: (task: EnrichedTask, nextStatus: TaskWorkStatus) => void;
  onUpdateTask: (taskId: string, patch: Partial<FdeTask>) => void;
  onEditTask: (task: EnrichedTask) => void;
  onDeleteTask: (taskId: string) => void;
  onCreateTaskInStatus: (status: TaskWorkStatus) => void;
  onOpenDispatch: (opts?: { taskId?: string; toMemberId?: string; reason?: string }) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
}

export function TaskKanbanBoard({
  tasks,
  memberMap,
  projectMap,
  goalMap,
  selectedTaskId,
  hasDetailDrawer,
  onSelectTask,
  onMoveTaskStatus,
  onUpdateTask,
  onEditTask,
  onDeleteTask,
  onCreateTaskInStatus,
  onOpenDispatch,
  onOpenContextMenu,
}: TaskKanbanBoardProps) {
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskWorkStatus | null>(null);

  const taskById = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks],
  );

  const groupedTasks = useMemo(() => {
    const map: Record<TaskWorkStatus, EnrichedTask[]> = {
      todo: [],
      in_progress: [],
      blocked: [],
      done: [],
    };
    for (const task of tasks) {
      map[task.resolvedStatus].push(task);
    }
    const prioWeight: Record<TaskPriority, number> = { 高: 0, 中: 1, 常规: 2 };
    (Object.keys(map) as TaskWorkStatus[]).forEach((st) => {
      map[st].sort((a, b) => prioWeight[a.priority] - prioWeight[b.priority]);
    });
    return map;
  }, [tasks]);

  const draggingTask = draggingTaskId ? taskById.get(draggingTaskId) ?? null : null;

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    task: EnrichedTask,
  ) => {
    setDraggingTaskId(task.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  };

  const handleDragEnd = () => {
    setDraggingTaskId(null);
    setDragOverStatus(null);
  };

  const handleColumnDragOver = (
    e: React.DragEvent<HTMLElement>,
    status: TaskWorkStatus,
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleColumnDragLeave = (
    e: React.DragEvent<HTMLElement>,
    status: TaskWorkStatus,
  ) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    if (dragOverStatus === status) {
      setDragOverStatus(null);
    }
  };

  const handleColumnDrop = (
    e: React.DragEvent<HTMLElement>,
    targetStatus: TaskWorkStatus,
  ) => {
    e.preventDefault();
    const transferredId = e.dataTransfer.getData('text/plain') || draggingTaskId;
    setDragOverStatus(null);
    setDraggingTaskId(null);
    if (!transferredId) return;
    const task = taskById.get(transferredId);
    if (!task || task.resolvedStatus === targetStatus) return;
    onMoveTaskStatus(task, targetStatus);
  };

  return (
    <div
      className={`grid gap-3.5 ${
        hasDetailDrawer
          ? 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-4'
          : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
      }`}
      data-testid="tasks-kanban-board"
    >
      {KANBAN_COLUMNS.map((col) => {
        const colTasks = groupedTasks[col.status];
        const colHours = colTasks.reduce((sum, t) => sum + t.hours, 0);
        const isDropTarget =
          dragOverStatus === col.status &&
          draggingTask !== null &&
          draggingTask.resolvedStatus !== col.status;

        return (
          <section
            key={col.status}
            data-kanban-column={col.status}
            aria-label={`${col.title} 看板列`}
            onDragOver={(e) => handleColumnDragOver(e, col.status)}
            onDragLeave={(e) => handleColumnDragLeave(e, col.status)}
            onDrop={(e) => handleColumnDrop(e, col.status)}
            className={`flex flex-col rounded-xl border transition-colors min-h-[360px] overflow-hidden ${
              isDropTarget
                ? col.dropRingClass
                : 'bg-slate-50/85 border-slate-200'
            }`}
          >
            {/* Top Status Accent Strip */}
            <div className={`h-0.5 w-full ${col.accentBarClass}`} />

            {/* Column Header */}
            <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-xs shrink-0 ${col.indicatorClass}`}
                />
                <h3 className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                  {col.title}
                </h3>
                <span
                  className={`text-xs font-mono-tabular font-semibold ${col.countClass}`}
                >
                  {colTasks.length}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {colHours}h
                </span>
                <button
                  type="button"
                  onClick={() => onCreateTaskInStatus(col.status)}
                  title={`在「${col.title}」中新建任务`}
                  aria-label={`在${col.title}中新建任务`}
                  className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Drop Indicator Banner when hovering with dragged card */}
            {isDropTarget && (
              <div className="mx-2.5 mt-2.5 px-3 py-1.5 rounded-lg border border-dashed border-current/40 bg-white/85 text-[11px] font-medium text-slate-700 text-center">
                移入「{col.title}」
              </div>
            )}

            {/* Cards Stack */}
            <div className="p-2.5 space-y-2.5 flex-1">
              {colTasks.length === 0 ? (
                <div className="h-full min-h-[210px] flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white/40 px-4 py-8 text-center">
                  <p className="text-[11px] text-slate-400">暂无任务</p>
                </div>
              ) : (
                colTasks.map((task) => {
                  const owner = memberMap.get(task.assigneeId);
                  const project = task.projectId
                    ? projectMap.get(task.projectId)
                    : undefined;
                  const goal = task.goalId ? goalMap.get(task.goalId) : undefined;
                  const typeMeta = TASK_TYPE_META[task.resolvedType];
                  const isSelected = selectedTaskId === task.id;
                  const isDragging = draggingTaskId === task.id;

                  return (
                    <div
                      key={task.id}
                      draggable
                      data-kanban-card-id={task.id}
                      data-task-status={task.resolvedStatus}
                      onDragStart={(e) => handleDragStart(e, task)}
                      onDragEnd={handleDragEnd}
                      onClick={() => onSelectTask(task.id)}
                      onContextMenu={(e) => {
                        onOpenContextMenu(e, {
                          subtitle: `${task.resolvedType} · ${owner?.name ?? '未分配'} · ${task.hours}h`,
                          title: task.title,
                          quickGroups: [
                            {
                              label: '变更任务状态',
                              columns: 4,
                              options: KANBAN_COLUMNS.map((c) => ({
                                id: `kanban-status-${c.status}`,
                                label: c.title,
                                active: task.resolvedStatus === c.status,
                                onSelect: () => onMoveTaskStatus(task, c.status),
                              })),
                            },
                            {
                              label: '任务类型',
                              columns: 3,
                              options: TASK_TYPES.map((tp) => ({
                                id: `kanban-type-${tp}`,
                                label: tp,
                                active: task.resolvedType === tp,
                                onSelect: () =>
                                  onUpdateTask(task.id, { taskType: tp }),
                              })),
                            },
                          ],
                          actions: [
                            {
                              id: 'kanban-edit',
                              label: '编辑任务详情与关联',
                              tone: 'primary',
                              onSelect: () => onEditTask(task),
                            },
                            {
                              id: 'kanban-dispatch',
                              label: '跨区调度转派',
                              onSelect: () =>
                                onOpenDispatch({
                                  taskId: task.id,
                                  reason: `看板转派任务「${task.title}」`,
                                }),
                            },
                            {
                              id: 'kanban-delete',
                              label: '删除此任务',
                              tone: 'danger',
                              dividerBefore: true,
                              onSelect: () => onDeleteTask(task.id),
                            },
                          ],
                        });
                      }}
                      className={`group rounded-lg border bg-white p-3 transition-all select-none cursor-grab active:cursor-grabbing ${
                        isDragging
                          ? 'opacity-45 scale-[0.98] border-blue-400 shadow-none'
                          : isSelected
                          ? 'border-blue-600 ring-2 ring-blue-600/15 shadow-sm'
                          : task.resolvedStatus === 'blocked'
                          ? 'border-red-200 hover:border-red-300 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 shadow-xs'
                      }`}
                    >
                      {/* Card Top Meta Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                          <GripVertical
                            className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0"
                            aria-hidden="true"
                          />
                          <span className={`font-semibold ${typeMeta.textColor}`}>
                            {task.resolvedType}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`font-medium ${PRIORITY_TEXT_COLOR[task.priority]}`}
                          >
                            {task.priority}优
                          </span>
                          {task.sourceRequirementCode && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono-tabular text-blue-700 font-medium truncate">
                                {task.sourceRequirementCode}
                              </span>
                            </>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`编辑任务 ${task.title}`}
                            title="编辑任务"
                            className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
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
                            className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`删除任务 ${task.title}`}
                            title="删除任务"
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Task Title */}
                      <div className="mt-1.5 text-[13px] font-medium text-slate-900 leading-snug line-clamp-2">
                        {task.title}
                      </div>

                      {/* Blocker Callout */}
                      {task.resolvedStatus === 'blocked' && task.blockerNote && (
                        <div className="mt-2 pl-2 border-l-2 border-red-400 text-[11px] text-red-700 leading-snug flex items-start gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-red-600" />
                          <span className="line-clamp-2">{task.blockerNote}</span>
                        </div>
                      )}

                      {/* Project & Goal Trace */}
                      {(project || goal) && (
                        <div className="mt-2 space-y-1 text-[11px] text-slate-500">
                          {project && (
                            <div className="flex items-center gap-1 min-w-0">
                              <FolderKanban className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-mono-tabular text-slate-500 shrink-0">
                                {project.code}
                              </span>
                              <span className="truncate text-slate-600">
                                {project.name}
                              </span>
                            </div>
                          )}
                          {goal && (
                            <div className="flex items-center gap-1 min-w-0">
                              <Target className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate text-slate-600">
                                {goal.title}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Progress Bar */}
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              task.resolvedStatus === 'blocked'
                                ? 'bg-red-600'
                                : task.resolvedStatus === 'done'
                                ? 'bg-emerald-600'
                                : task.resolvedStatus === 'todo'
                                ? 'bg-slate-400'
                                : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, task.progress)}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[10.5px] font-medium text-slate-500 shrink-0">
                          {task.progress}%
                        </span>
                      </div>

                      {/* Card Footer: Owner, Hours, Due Date, Quick Status Select */}
                      <div
                        className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {owner && (
                            <MoleCharacterSvg
                              variant={owner.moleVariant}
                              status="nominal"
                              size={18}
                            />
                          )}
                          <span className="font-medium text-slate-700 truncate">
                            {owner?.name ?? '未分配'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-slate-500">
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-0.5">
                              <CalendarClock className="w-3 h-3 text-slate-400" />
                              {task.dueDate}
                            </span>
                          )}
                          <span className="font-semibold text-slate-700">
                            {task.hours}h
                          </span>
                          <select
                            aria-label={`${task.title} 看板状态切换`}
                            value={task.resolvedStatus}
                            onChange={(e) =>
                              onMoveTaskStatus(
                                task,
                                e.target.value as TaskWorkStatus,
                              )
                            }
                            className={`text-[10.5px] font-sans font-medium bg-slate-50 border border-slate-200 hover:border-slate-300 rounded px-1 py-0.5 focus:outline-none focus:border-blue-600 cursor-pointer ${
                              TASK_STATUS_META[task.resolvedStatus].textColor
                            }`}
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c.status} value={c.status}>
                                {c.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
