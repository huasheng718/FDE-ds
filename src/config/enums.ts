import type {
  GoalCadence,
  GoalStatus,
  IssueKind,
  IssueRepoSyncStatus,
  IssueStatus,
  NotificationCategory,
  RequirementSourceChannel,
  RequirementStatus,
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
  高: { label: '高', textColor: 'text-text-error-primary', order: 0 },
  中: { label: '中', textColor: 'text-status-yellow-text', order: 1 },
  常规: { label: '常规', textColor: 'text-text-tertiary', order: 2 },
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
    textColor: 'text-status-blue-text',
    hint: '业务访谈、现场摸底与可行性调研',
  },
  产品: {
    label: '产品',
    textColor: 'text-status-purple-text',
    hint: '方案设计、原型流程与规则清单梳理',
  },
  coding: {
    label: 'coding',
    textColor: 'text-accent-700',
    hint: '脚本开发、模型调优与系统联调实现',
  },
  汇报: {
    label: '汇报',
    textColor: 'text-state-success-text',
    hint: '阶段复盘、交付汇报与业务方验收对齐',
  },
  开会: {
    label: '开会',
    textColor: 'text-status-yellow-text',
    hint: '需求评审、跨组对齐与项目例会同步',
  },
  学习: {
    label: '学习',
    textColor: 'text-text-secondary',
    hint: '知识库研读、技术预研与能力提升',
  },
};

/* ------------------------------- 任务状态 ------------------------------- */

export const TASK_STATUS_META: Record<
  TaskWorkStatus,
  { label: string; textColor: string; order: number }
> = {
  todo: { label: '待处理', textColor: 'text-text-secondary', order: 0 },
  in_progress: { label: '处理中', textColor: 'text-accent-700', order: 1 },
  blocked: { label: '已阻塞', textColor: 'text-text-error-primary', order: 2 },
  done: { label: '已完成', textColor: 'text-state-success-text', order: 3 },
};

/* ------------------------------- 目标状态 ------------------------------- */

export const GOAL_STATUS_META: Record<GoalStatus, EnumMeta> = {
  planned: { label: '已规划', textColor: 'text-text-secondary', order: 0 },
  in_progress: { label: '推进中', textColor: 'text-accent-700', order: 1 },
  at_risk: { label: '有风险', textColor: 'text-text-error-primary', order: 2 },
  completed: { label: '已完成', textColor: 'text-state-success-text', order: 3 },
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

/* ------------------------------ 目标周期 ------------------------------ */

export const GOAL_CADENCE_META: Record<
  GoalCadence,
  { label: string; shortLabel: string; textColor: string }
> = {
  weekly: { label: '周目标', shortLabel: '周目标', textColor: 'text-text-primary' },
  monthly: { label: '月目标', shortLabel: '月目标', textColor: 'text-status-purple-text' },
  probation: { label: '试用期', shortLabel: '试用期', textColor: 'text-status-yellow-text' },
};

export const GOAL_CADENCE_LABEL: Record<GoalCadence, string> = {
  weekly: GOAL_CADENCE_META.weekly.label,
  monthly: GOAL_CADENCE_META.monthly.label,
  probation: GOAL_CADENCE_META.probation.label,
};

/* ------------------------------ 需求状态 ------------------------------ */

export const REQ_STATUS_META: Record<RequirementStatus, { label: string; textColor: string }> = {
  new: { label: '待评审', textColor: 'text-status-yellow-text' },
  triaging: { label: '评估中', textColor: 'text-accent-600' },
  planned: { label: '已规划', textColor: 'text-state-success-text' },
  deferred: { label: '已暂缓', textColor: 'text-text-tertiary' },
};

export const REQ_STATUS_ORDER: Record<RequirementStatus, number> = {
  new: 0,
  triaging: 1,
  planned: 2,
  deferred: 3,
};

export const REQ_SOURCE_CHANNELS: RequirementSourceChannel[] = [
  '业务 BP 访谈',
  '企微群聊',
  '项目现场',
  '管理层交办',
  '线上反馈',
];

/* ------------------------------ Issue 状态 ------------------------------ */

export const ISSUE_STATUS_META: Record<IssueStatus, { label: string; textColor: string }> = {
  open: { label: '待处理', textColor: 'text-status-yellow-text' },
  reviewing: { label: '评审中', textColor: 'text-accent-600' },
  pr_submitted: { label: '已提交 PR', textColor: 'text-status-purple-text' },
  merged: { label: '已合入', textColor: 'text-state-success-text' },
  closed: { label: '已关闭', textColor: 'text-text-tertiary' },
};

export const ISSUE_REPO_SYNC_META: Record<
  IssueRepoSyncStatus,
  { label: string; textColor: string }
> = {
  local_draft: { label: '本地草稿', textColor: 'text-text-tertiary' },
  pushed_branch: { label: '已推分支', textColor: 'text-accent-600' },
  pr_opened: { label: 'PR 待审', textColor: 'text-status-purple-text' },
  merged: { label: '已合入 main', textColor: 'text-state-success-text' },
};

export const ISSUE_KIND_LABEL: Record<IssueKind, string> = {
  optimization: '优化建议',
  repo_change: '代码仓修改',
};

/* ------------------------------ 通知分类 ------------------------------ */

export const NOTIFICATION_CATEGORY_META: Record<
  NotificationCategory,
  { label: string; textColor: string }
> = {
  sla: { label: 'SLA 预警', textColor: 'text-text-error-primary' },
  requirement: { label: '需求协同', textColor: 'text-accent-600' },
  task: { label: '任务推进', textColor: 'text-accent-700' },
  goal: { label: '目标进度', textColor: 'text-status-purple-text' },
  dispatch: { label: '跨区调度', textColor: 'text-status-yellow-text' },
  knowledge: { label: '知识资产', textColor: 'text-status-cyan-text' },
  performance: { label: '月度绩效', textColor: 'text-state-success-text' },
  issue: { label: 'Issue 仓', textColor: 'text-status-purple-text' },
  system: { label: '系统消息', textColor: 'text-text-secondary' },
};
