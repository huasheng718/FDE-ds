import type { FdeMember, FdeProject, FdeTask, OpenGlobalContextMenuFn, TaskType, TaskWorkStatus, WorkGoal } from '../types/fde';

export interface EnrichedTask extends FdeTask {
  resolvedType: TaskType;
  resolvedStatus: TaskWorkStatus;
}

export interface KanbanColumnSpec {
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

export interface TaskKanbanBoardProps {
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
