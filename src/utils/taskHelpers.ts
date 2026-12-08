import {
  FdeTask,
  TaskPriority,
  TaskType,
  TaskWorkStatus,
} from '../types/fde';

export const TASK_TYPES: TaskType[] = [
  '调研',
  '产品',
  'coding',
  '汇报',
  '开会',
  '学习',
];

export const TASK_TYPE_META: Record<
  TaskType,
  { label: string; textColor: string; hint: string }
> = {
  调研: {
    label: '调研',
    textColor: 'text-sky-700',
    hint: '业务访谈、现场摸底与可行性调研',
  },
  产品: {
    label: '产品',
    textColor: 'text-indigo-700',
    hint: '方案设计、原型流程与规则清单梳理',
  },
  coding: {
    label: 'coding',
    textColor: 'text-blue-700',
    hint: '脚本开发、模型调优与系统联调实现',
  },
  汇报: {
    label: '汇报',
    textColor: 'text-emerald-700',
    hint: '阶段复盘、交付汇报与业务方验收对齐',
  },
  开会: {
    label: '开会',
    textColor: 'text-amber-700',
    hint: '需求评审、跨组对齐与项目例会同步',
  },
  学习: {
    label: '学习',
    textColor: 'text-slate-700',
    hint: '知识库研读、技术预研与能力提升',
  },
};

export const TASK_STATUS_META: Record<
  TaskWorkStatus,
  { label: string; textColor: string }
> = {
  todo: { label: '待处理', textColor: 'text-slate-600' },
  in_progress: { label: '处理中', textColor: 'text-blue-700' },
  blocked: { label: '已阻塞', textColor: 'text-red-600' },
  done: { label: '已完成', textColor: 'text-emerald-700' },
};

export interface NewTaskPayload {
  title: string;
  taskType: TaskType;
  status: TaskWorkStatus;
  projectId: string;
  goalId?: string;
  sourceRequirementId?: string;
  sourceRequirementCode?: string;
  assigneeId: string;
  hours: number;
  priority: TaskPriority;
  progress: number;
  dueDate?: string;
  description?: string;
  isBottleneck?: boolean;
  blockerNote?: string;
}

export function mapTaskTypeToCategory(
  taskType: TaskType,
  isBlocked?: boolean,
): FdeTask['category'] {
  if (isBlocked) return '故障排障';
  if (taskType === 'coding' || taskType === '产品') return '架构联调';
  return '现场部署';
}

export function inferTaskType(task: FdeTask): TaskType {
  if (task.taskType) return task.taskType;
  const title = task.title.toLowerCase();
  if (title.includes('调研') || title.includes('访谈') || title.includes('摸底')) {
    return '调研';
  }
  if (title.includes('汇报') || title.includes('复盘') || title.includes('演示')) {
    return '汇报';
  }
  if (title.includes('会') || title.includes('评审') || title.includes('对齐')) {
    return '开会';
  }
  if (title.includes('学习') || title.includes('研读') || title.includes('培训')) {
    return '学习';
  }
  if (task.category === '架构联调' || title.includes('清单') || title.includes('规范')) {
    return '产品';
  }
  return 'coding';
}

export function inferTaskStatus(task: FdeTask): TaskWorkStatus {
  if (task.status) return task.status;
  if (task.isBottleneck) return 'blocked';
  if (task.progress >= 100) return 'done';
  if (task.progress > 0) return 'in_progress';
  return 'todo';
}
