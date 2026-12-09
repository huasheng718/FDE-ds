import {
  FdeTask,
  TaskPriority,
  TaskType,
  TaskWorkStatus,
} from '../types/fde';

// 枚举配置已集中到 src/config/enums.ts，这里保留再导出以兼容既有 import。
export {
  TASK_TYPES,
  TASK_TYPE_META,
  TASK_STATUS_META,
  TASK_PRIORITY_META,
  TASK_PRIORITY_ORDER,
  TASK_PRIORITY_TEXT_COLOR,
  TASK_PRIORITY_OPTIONS,
} from '../config/enums';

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
