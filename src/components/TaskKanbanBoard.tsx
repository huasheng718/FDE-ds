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
import type { EnrichedTask, TaskKanbanBoardProps } from './taskKanbanModel';
import type { TaskWorkStatus } from '../types/fde';
import { KANBAN_COLUMNS } from './taskKanbanModel';
import { TASK_PRIORITY_ORDER, TASK_STATUS_META, TASK_TYPES, TASK_TYPE_META, TASK_PRIORITY_TEXT_COLOR } from '../config/enums';
import { MoleCharacterSvg } from './MoleCharacterSvg';

export type { EnrichedTask, TaskKanbanBoardProps } from './taskKanbanModel';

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
    (Object.keys(map) as TaskWorkStatus[]).forEach((st) => {
      map[st].sort(
        (a, b) => TASK_PRIORITY_ORDER[a.priority] - TASK_PRIORITY_ORDER[b.priority],
      );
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
                : 'bg-background-secondary-default/85 border-border-button-default'
            }`}
          >
            {/* Top Status Accent Strip */}
            <div className={`h-0.5 w-full ${col.accentBarClass}`} />

            {/* Column Header */}
            <div className="px-3.5 py-2.5 bg-background-primary-default border-b border-border-button-default flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-xs shrink-0 ${col.indicatorClass}`}
                />
                <h3 className="text-xs font-semibold text-text-primary whitespace-nowrap">
                  {col.title}
                </h3>
                <span
                  className={`text-xs font-mono-tabular font-semibold ${col.countClass}`}
                >
                  {colTasks.length}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono-tabular text-text-tertiary">
                  {colHours}h
                </span>
                <button
                  type="button"
                  onClick={() => onCreateTaskInStatus(col.status)}
                  title={`在「${col.title}」中新建任务`}
                  aria-label={`在${col.title}中新建任务`}
                  className="p-1 text-text-tertiary hover:text-accent-600 hover:bg-accent-50 rounded transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Drop Indicator Banner when hovering with dragged card */}
            {isDropTarget && (
              <div className="mx-2.5 mt-2.5 px-3 py-1.5 rounded-lg border border-dashed border-current/40 bg-background-primary-default/85 text-[11px] font-medium text-text-secondary text-center">
                移入「{col.title}」
              </div>
            )}

            {/* Cards Stack */}
            <div className="p-2.5 space-y-2.5 flex-1">
              {colTasks.length === 0 ? (
                <div className="h-full min-h-[210px] flex flex-col items-center justify-center rounded-lg border border-dashed border-border-button-default bg-background-primary-default/40 px-4 py-8 text-center">
                  <p className="text-[11px] text-text-tertiary">暂无任务</p>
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
                      className={`group rounded-lg border bg-background-primary-default p-3 transition-all select-none cursor-grab active:cursor-grabbing ${
                        isDragging
                          ? 'opacity-45 scale-[0.98] border-accent-400 shadow-none'
                          : isSelected
                          ? 'border-accent-600 ring-2 ring-border-focus-ring/15 shadow-sm'
                          : task.resolvedStatus === 'blocked'
                          ? 'border-border-error-default/50 hover:border-border-error-default/70 shadow-xs'
                          : 'border-border-button-default hover:border-border-button-hover shadow-xs'
                      }`}
                    >
                      {/* Card Top Meta Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                          <GripVertical
                            className="w-3.5 h-3.5 text-text-disabled group-hover:text-text-tertiary shrink-0"
                            aria-hidden="true"
                          />
                          <span className={`font-semibold ${typeMeta.textColor}`}>
                            {task.resolvedType}
                          </span>
                          <span className="text-text-disabled" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`font-medium ${TASK_PRIORITY_TEXT_COLOR[task.priority]}`}
                          >
                            {task.priority}优
                          </span>
                          {task.sourceRequirementCode && (
                            <>
                              <span className="text-text-disabled" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono-tabular text-accent-700 font-medium truncate">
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
                            className="p-1 text-text-tertiary hover:text-accent-600 hover:bg-accent-50 rounded cursor-pointer"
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
                            className="p-1 text-text-tertiary hover:text-accent-600 hover:bg-accent-50 rounded cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            aria-label={`删除任务 ${task.title}`}
                            title="删除任务"
                            className="p-1 text-text-tertiary hover:text-text-error-primary hover:bg-background-tertiary-error/60 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Task Title */}
                      <div className="mt-1.5 text-[13px] font-medium text-text-primary leading-snug line-clamp-2">
                        {task.title}
                      </div>

                      {/* Blocker Callout */}
                      {task.resolvedStatus === 'blocked' && task.blockerNote && (
                        <div className="mt-2 pl-2 border-l-2 border-border-error-default text-[11px] text-text-destructive leading-snug flex items-start gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-text-error-primary" />
                          <span className="line-clamp-2">{task.blockerNote}</span>
                        </div>
                      )}

                      {/* Project & Goal Trace */}
                      {(project || goal) && (
                        <div className="mt-2 space-y-1 text-[11px] text-text-tertiary">
                          {project && (
                            <div className="flex items-center gap-1 min-w-0">
                              <FolderKanban className="w-3 h-3 text-text-tertiary shrink-0" />
                              <span className="font-mono-tabular text-text-tertiary shrink-0">
                                {project.code}
                              </span>
                              <span className="truncate text-text-secondary">
                                {project.name}
                              </span>
                            </div>
                          )}
                          {goal && (
                            <div className="flex items-center gap-1 min-w-0">
                              <Target className="w-3 h-3 text-text-tertiary shrink-0" />
                              <span className="truncate text-text-secondary">
                                {goal.title}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Progress Bar */}
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-background-tertiary-default rounded-sm overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              task.resolvedStatus === 'blocked'
                                ? 'bg-text-error-primary'
                                : task.resolvedStatus === 'done'
                                ? 'bg-state-success-text'
                                : task.resolvedStatus === 'todo'
                                ? 'bg-background-quaternary-hover'
                                : 'bg-accent-600'
                            }`}
                            style={{ width: `${Math.min(100, task.progress)}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[10.5px] font-medium text-text-tertiary shrink-0">
                          {task.progress}%
                        </span>
                      </div>

                      {/* Card Footer: Owner, Hours, Due Date, Quick Status Select */}
                      <div
                        className="mt-2.5 pt-2 border-t border-separator-border flex items-center justify-between gap-2 text-[11px]"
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
                          <span className="font-medium text-text-secondary truncate">
                            {owner?.name ?? '未分配'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-text-tertiary">
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-0.5">
                              <CalendarClock className="w-3 h-3 text-text-tertiary" />
                              {task.dueDate}
                            </span>
                          )}
                          <span className="font-semibold text-text-secondary">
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
                            className={`text-[10.5px] font-sans font-medium bg-background-secondary-default border border-border-button-default hover:border-border-button-hover rounded px-1 py-0.5 focus:outline-none focus:border-accent-600 cursor-pointer ${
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
