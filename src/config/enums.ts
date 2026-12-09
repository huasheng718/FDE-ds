import type {
  GoalStatus,
  TaskPriority,
  TaskType,
  TaskWorkStatus,
} from '../types/fde';

/**
 * 统一枚举配置注册表。
 *
 * 所有枚举的展示文案、颜色、排序权重集中在此维护；组件不得再各自
 * 定义同名的 *_META / *_LABEL / *_COLOR / *Rank 表，否则改一个选项
 * 需要同步多处且容易漏改。
 *
 * 数值/字符串“值”本身仍由 src/types/fde.ts 的联合类型定义，
 * 本文件只承载“配置”。
 */

export interface EnumMeta {
  label: string;
  textColor: string;
  order: number;
}

/* ------------------------------ 任务优先级 ------------------------------ */

export const TASK_PRIORITY_OPTIONS: TaskPriority[] = ['高', '中', '常规'];

export const TASK_PRIORITY_META: Record<TaskPriority, EnumMeta> = {
  高: { label: '高', textColor: 'text-red-600', order: 0 },
  中: { label: '中', textColor: 'text-amber-600', order: 1 },
  常规: { label: '常规', textColor: 'text-slate-500', order: 2 },
};

/** 排序权重：数字越小越靠前。 */
export const TASK_PRIORITY_ORDER: Record<TaskPriority, number> = {
  高: TASK_PRIORITY_META['高'].order,
  中: TASK_PRIORITY_META['中'].order,
  常规: TASK_PRIORITY_META['常规'].order,
};

/** 便于直接拼接 Tailwind 文本色类名。 */
export const TASK_PRIORITY_TEXT_COLOR: Record<TaskPriority, string> = {
  高: TASK_PRIORITY_META['高'].textColor,
  中: TASK_PRIORITY_META['中'].textColor,
  常规: TASK_PRIORITY_META['常规'].textColor,
};

/* ------------------------------- 任务类型 ------------------------------- */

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

/* ------------------------------- 任务状态 ------------------------------- */

export const TASK_STATUS_META: Record<
  TaskWorkStatus,
  { label: string; textColor: string; order: number }
> = {
  todo: { label: '待处理', textColor: 'text-slate-600', order: 0 },
  in_progress: { label: '处理中', textColor: 'text-blue-700', order: 1 },
  blocked: { label: '已阻塞', textColor: 'text-red-600', order: 2 },
  done: { label: '已完成', textColor: 'text-emerald-700', order: 3 },
};

/* ------------------------------- 目标状态 ------------------------------- */

export const GOAL_STATUS_META: Record<GoalStatus, EnumMeta> = {
  planned: { label: '已规划', textColor: 'text-slate-600', order: 0 },
  in_progress: { label: '推进中', textColor: 'text-blue-700', order: 1 },
  at_risk: { label: '有风险', textColor: 'text-red-600', order: 2 },
  completed: { label: '已完成', textColor: 'text-emerald-700', order: 3 },
};

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  planned: GOAL_STATUS_META.planned.label,
  in_progress: GOAL_STATUS_META.in_progress.label,
  at_risk: GOAL_STATUS_META.at_risk.label,
  completed: GOAL_STATUS_META.completed.label,
};

export const GOAL_STATUS_TEXT_COLOR: Record<GoalStatus, string> = {
  planned: GOAL_STATUS_META.planned.textColor,
  in_progress: GOAL_STATUS_META.in_progress.textColor,
  at_risk: GOAL_STATUS_META.at_risk.textColor,
  completed: GOAL_STATUS_META.completed.textColor,
};

export const GOAL_STATUS_ORDER: Record<GoalStatus, number> = {
  planned: GOAL_STATUS_META.planned.order,
  in_progress: GOAL_STATUS_META.in_progress.order,
  at_risk: GOAL_STATUS_META.at_risk.order,
  completed: GOAL_STATUS_META.completed.order,
};
