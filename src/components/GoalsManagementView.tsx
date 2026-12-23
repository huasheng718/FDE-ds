import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ColumnVisibilityState,
  ExpandedState,
  GroupingState,
  RowSelectionState,
  SortingState,
  aggregationFn_count,
  aggregationFn_mean,
  columnFilteringFeature,
  columnGroupingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  globalFilteringFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Columns3,
  Compass,
  Copy,
  Download,
  EyeOff,
  Layers,
  ListChecks,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import { InputBase } from '@/components/base/input/input';
import { addLocalDays, formatLocalMonthDay } from '../utils/date';
import {
  AiAgentWorker,
  FdeMember,
  FdeProject,
  GoalCadence,
  GoalOwnerType,
  GoalStatus,
  PerspectiveMode,
  SelectedEntity,
  TaskPriority,
  WorkGoal,
} from '../types/fde';
import {
  GOAL_MONTH_OPTIONS,
  GOAL_PROBATION_OPTIONS,
  GOAL_WEEK_OPTIONS,
} from '../config/workspaceConfig';
import {
  GOAL_CADENCE_META,
  GOAL_STATUS_META,
  TASK_PRIORITY_TEXT_COLOR,
} from '../config/enums';

interface GoalsManagementViewProps {
  goals: WorkGoal[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  onAddGoalsBatch: (goals: Array<Omit<WorkGoal, 'id'>>) => void;
  onUpdateGoal: (goalId: string, patch: Partial<WorkGoal>) => void;
  onBulkUpdateGoals: (goalIds: string[], patch: Partial<WorkGoal>) => void;
  onDuplicateGoals: (goalIds: string[]) => void;
  onBulkDeleteGoals: (goalIds: string[]) => void;
  onToggleKeyResult: (goalId: string, krId: string) => void;
  onAddKeyResult: (goalId: string, title: string) => void;
  onDeleteKeyResult: (goalId: string, krId: string) => void;
  onLocateInCockpit: (entity: SelectedEntity, perspective: PerspectiveMode) => void;
  onNotify: (text: string) => void;
  onCloseGlobalContextMenu?: () => void;
}

type GroupByMode = 'none' | 'periodKey' | 'ownerKey' | 'projectKey' | 'status';

interface GoalTableRow extends WorkGoal {
  ownerKey: string;
  ownerName: string;
  projectKey: string;
  projectName: string;
}

type TableContextMenuState =
  | {
      kind: 'row';
      x: number;
      y: number;
      goalId: string;
    }
  | {
      kind: 'group';
      x: number;
      y: number;
      rowId: string;
      title: string;
      isExpanded: boolean;
      leafGoalIds: string[];
      presetPatch: Partial<WorkGoal>;
    }
  | {
      kind: 'header';
      x: number;
      y: number;
      columnId: string;
      label: string;
      canSort: boolean;
      sortedDir: false | 'asc' | 'desc';
      canHide: boolean;
      canResize: boolean;
      groupableMode: GroupByMode | null;
    };

const goalTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowAggregationFeature,
  rowSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
  },
  aggregationFns: {
    mean: aggregationFn_mean,
    count: aggregationFn_count,
  },
});

const goalColumnHelper = createColumnHelper<typeof goalTableFeatures, GoalTableRow>();

const getPeriodOptionsByCadence = (cadence: GoalCadence) => {
  if (cadence === 'monthly') return GOAL_MONTH_OPTIONS;
  if (cadence === 'probation') return GOAL_PROBATION_OPTIONS;
  return GOAL_WEEK_OPTIONS;
};

const getDefaultDueDateByCadence = (cadence: GoalCadence) => {
  if (cadence === 'monthly') return formatLocalMonthDay(addLocalDays(14));
  if (cadence === 'probation') return formatLocalMonthDay(addLocalDays(21));
  return formatLocalMonthDay(addLocalDays(5));
};

const ALL_PERIOD_OPTIONS = [
  ...GOAL_WEEK_OPTIONS.map((w) => ({ ...w, cadence: 'weekly' as const })),
  ...GOAL_MONTH_OPTIONS.map((m) => ({ ...m, cadence: 'monthly' as const })),
  ...GOAL_PROBATION_OPTIONS.map((p) => ({ ...p, cadence: 'probation' as const })),
];

export function GoalsManagementView({
  goals,
  members,
  aiAgents,
  projects,
  onAddGoalsBatch,
  onUpdateGoal,
  onBulkUpdateGoals,
  onDuplicateGoals,
  onBulkDeleteGoals,
  onToggleKeyResult,
  onAddKeyResult,
  onDeleteKeyResult,
  onLocateInCockpit,
  onNotify,
  onCloseGlobalContextMenu,
}: GoalsManagementViewProps) {
  // TanStack Table core states
  const [groupBy, setGroupBy] = useState<GroupByMode>('periodKey');
  const [grouping, setGrouping] = useState<GroupingState>(['periodKey']);
  const [expanded, setExpanded] = useState<ExpandedState>(true);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [isFieldMenuOpen, setIsFieldMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<TableContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const contextMenuOpenedAtRef = useRef<number>(0);
  const openScrollYRef = useRef<number>(0);

  // Filters
  const [cadenceFilter, setCadenceFilter] = useState<'all' | GoalCadence>('all');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Bottom quick-add trailing spreadsheet row state
  const quickTitleInputRef = useRef<HTMLInputElement | null>(null);
  const [quickCadence, setQuickCadence] = useState<GoalCadence>('weekly');
  const [quickPeriodKey, setQuickPeriodKey] = useState<string>(GOAL_WEEK_OPTIONS[0].key);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTarget, setQuickTarget] = useState('');
  const [quickOwnerComposite, setQuickOwnerComposite] = useState<string>(
    `member::${members[0]?.id ?? 'fde-chuke'}`,
  );
  const [quickProjectId, setQuickProjectId] = useState<string>(projects[0]?.id ?? '');
  const [quickParentMonthlyId, setQuickParentMonthlyId] = useState<string>('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('高');
  const [quickDueDate, setQuickDueDate] = useState(() => getDefaultDueDateByCadence('weekly'));

  // Key Results / Subtasks slide-over drawer state
  const [activeKrGoalId, setActiveKrGoalId] = useState<string | null>(null);
  const [newKrText, setNewKrText] = useState('');
  const newKrInputRef = useRef<HTMLInputElement | null>(null);

  // Batch paste import dialog state
  const [isBatchPasteOpen, setIsBatchPasteOpen] = useState(false);
  const [pasteCadence, setPasteCadence] = useState<GoalCadence>('weekly');
  const [pastePeriodKey, setPastePeriodKey] = useState<string>(GOAL_WEEK_OPTIONS[0].key);
  const [pasteDefaultOwner, setPasteDefaultOwner] = useState<string>(
    `member::${members[0]?.id ?? 'fde-chuke'}`,
  );
  const [pasteDefaultProject, setPasteDefaultProject] = useState<string>(projects[0]?.id ?? '');
  const [pasteRawText, setPasteRawText] = useState('');

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const agentMap = useMemo(() => new Map(aiAgents.map((a) => [a.id, a])), [aiAgents]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const monthlyGoalsAll = useMemo(
    () => goals.filter((g) => g.cadence === 'monthly'),
    [goals],
  );

  const resolveOwnerName = (ownerType: GoalOwnerType, ownerId: string) => {
    if (ownerType === 'agent') return agentMap.get(ownerId)?.name ?? 'AI Agent';
    return memberMap.get(ownerId)?.name ?? '未知成员';
  };

  const resolvePeriodLabel = (cadence: GoalCadence, periodKey: string) => {
    const list = getPeriodOptionsByCadence(cadence);
    return list.find((item) => item.key === periodKey)?.label ?? periodKey;
  };

  // Pre-filter by toolbar dropdowns + enrich rows for TanStack Table grouping/sorting
  const tableData = useMemo<GoalTableRow[]>(() => {
    return goals
      .filter((g) => {
        if (cadenceFilter !== 'all' && g.cadence !== cadenceFilter) return false;
        if (periodFilter !== 'all' && g.periodKey !== periodFilter) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        if (ownerFilter !== 'all') {
          const [fType, fId] = ownerFilter.split('::');
          if (g.ownerType !== fType || g.ownerId !== fId) return false;
        }
        return true;
      })
      .map((g) => {
        const ownerName = resolveOwnerName(g.ownerType, g.ownerId);
        const proj = g.projectId ? projectMap.get(g.projectId) : undefined;
        return {
          ...g,
          ownerKey: `${g.ownerType}::${g.ownerId}`,
          ownerName: g.ownerType === 'agent' ? `${ownerName} (AI)` : ownerName,
          projectKey: g.projectId || '__global__',
          projectName: proj ? `${proj.code} · ${proj.name}` : '全局 / 跨区目标',
        };
      });
  }, [goals, cadenceFilter, periodFilter, statusFilter, ownerFilter, memberMap, agentMap, projectMap]);

  const columns = useMemo(
    () =>
      goalColumnHelper.columns([
        goalColumnHelper.display({
          id: 'select',
          size: 38,
          enableSorting: false,
          enableHiding: false,
          enableResizing: false,
          enableGrouping: false,
          header: ({ table }) => (
            <div className="flex items-center justify-center">
              <input
                type="checkbox"
                aria-label="全选当前行"
                checked={table.getIsAllRowsSelected()}
                onChange={table.getToggleAllRowsSelectedHandler()}
                className="rounded border-border-button-hover text-accent-600 cursor-pointer"
              />
            </div>
          ),
          cell: ({ row }) => (
            <div className="flex items-center justify-center">
              <input
                type="checkbox"
                aria-label={`选择 ${row.original.title}`}
                checked={row.getIsSelected()}
                disabled={!row.getCanSelect()}
                onChange={row.getToggleSelectedHandler()}
                className="rounded border-border-button-hover text-accent-600 cursor-pointer"
              />
            </div>
          ),
        }),
        goalColumnHelper.display({
          id: 'rowNum',
          header: '#',
          size: 42,
          enableSorting: false,
          enableHiding: false,
          enableResizing: false,
          enableGrouping: false,
          cell: ({ row }) => (
            <div className="text-center font-mono-tabular text-[11px] text-text-tertiary">
              {row.index + 1}
            </div>
          ),
        }),
        goalColumnHelper.accessor('cadence', {
          id: 'cadence',
          header: '周期',
          size: 82,
          enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <select
              aria-label={`${goal.title} 周期`}
              value={goal.cadence}
              onChange={(e) => {
                const nextCadence = e.target.value as GoalCadence;
                const defaultOpt = getPeriodOptionsByCadence(nextCadence)[0];
                onUpdateGoal(goal.id, {
                  cadence: nextCadence,
                  periodKey: defaultOpt.key,
                  periodLabel: defaultOpt.label,
                  parentMonthlyGoalId:
                    nextCadence === 'weekly' ? goal.parentMonthlyGoalId : undefined,
                });
              }}
              className={`w-full h-10 px-2 bg-transparent text-xs font-medium focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer ${GOAL_CADENCE_META[goal.cadence].textColor}`}
            >
              <option value="weekly">周目标</option>
              <option value="monthly">月目标</option>
              <option value="probation">试用期</option>
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('periodKey', {
          id: 'periodKey',
          header: '时间段',
          size: 168,
        cell: ({ row }) => {
          const goal = row.original;
          const periodOptions = getPeriodOptionsByCadence(goal.cadence);
          return (
            <select
              aria-label={`${goal.title} 时间段`}
              value={goal.periodKey}
              onChange={(e) => {
                const nextKey = e.target.value;
                onUpdateGoal(goal.id, {
                  periodKey: nextKey,
                  periodLabel: resolvePeriodLabel(goal.cadence, nextKey),
                });
              }}
              className="w-full h-10 px-2 bg-transparent text-xs text-text-secondary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer truncate"
            >
              {periodOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('title', {
          id: 'title',
          header: '核心工作内容',
          size: 270,
        enableHiding: false,
        enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <input
              type="text"
              aria-label="核心工作内容"
              value={goal.title}
              onChange={(e) => onUpdateGoal(goal.id, { title: e.target.value })}
              className="w-full h-10 px-2.5 bg-transparent font-medium text-text-primary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring truncate"
            />
          );
        },
        }),
        goalColumnHelper.accessor('targetLabel', {
          id: 'targetLabel',
          header: '量化验收标准',
          size: 225,
        enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <input
              type="text"
              aria-label="量化验收标准"
              value={goal.targetLabel}
              onChange={(e) => onUpdateGoal(goal.id, { targetLabel: e.target.value })}
              className="w-full h-10 px-2.5 bg-transparent text-text-secondary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring truncate"
            />
          );
        },
        }),
        goalColumnHelper.accessor('ownerKey', {
          id: 'ownerKey',
          header: '主责人',
          size: 118,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <select
              aria-label={`${goal.title} 主责人`}
              value={goal.ownerKey}
              onChange={(e) => {
                const [oType, oId] = e.target.value.split('::');
                onUpdateGoal(goal.id, {
                  ownerType: oType === 'agent' ? 'agent' : 'member',
                  ownerId: oId,
                });
              }}
              className={`w-full h-10 px-2 bg-transparent text-xs focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer truncate ${
                goal.ownerType === 'agent' ? 'text-status-purple-text font-medium' : 'text-text-primary'
              }`}
            >
              <optgroup label="人类 FDE">
                {members.map((m) => (
                  <option key={m.id} value={`member::${m.id}`}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="AI Agent">
                {aiAgents.map((a) => (
                  <option key={a.id} value={`agent::${a.id}`}>
                    {a.name} (AI)
                  </option>
                ))}
              </optgroup>
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('projectKey', {
          id: 'projectKey',
          header: '关联矿区项目',
          size: 150,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <select
              aria-label={`${goal.title} 关联项目`}
              value={goal.projectId ?? ''}
              onChange={(e) =>
                onUpdateGoal(goal.id, { projectId: e.target.value || undefined })
              }
              className="w-full h-10 px-2 bg-transparent text-xs text-text-secondary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer truncate"
            >
              <option value="">全局 / 无</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('parentMonthlyGoalId', {
          id: 'parentMonthlyGoalId',
          header: '承接月目标',
          size: 154,
        enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          if (goal.cadence !== 'weekly') {
            return <div className="px-2.5 text-text-disabled select-none">—</div>;
          }
          return (
            <select
              aria-label={`${goal.title} 承接月目标`}
              value={goal.parentMonthlyGoalId ?? ''}
              onChange={(e) =>
                onUpdateGoal(goal.id, {
                  parentMonthlyGoalId: e.target.value || undefined,
                })
              }
              className="w-full h-10 px-2 bg-transparent text-xs text-accent-700 focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer truncate"
            >
              <option value="">—</option>
              {monthlyGoalsAll.map((mg) => (
                <option key={mg.id} value={mg.id}>
                  {mg.title}
                </option>
              ))}
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('priority', {
          id: 'priority',
          header: '优先级',
          size: 76,
        enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <select
              aria-label={`${goal.title} 优先级`}
              value={goal.priority}
              onChange={(e) =>
                onUpdateGoal(goal.id, { priority: e.target.value as TaskPriority })
              }
              className={`w-full h-10 px-2 bg-transparent text-xs font-medium focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer ${TASK_PRIORITY_TEXT_COLOR[goal.priority]}`}
            >
              <option value="高">高</option>
              <option value="中">中</option>
              <option value="常规">常规</option>
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('status', {
          id: 'status',
          header: '状态',
          size: 98,
        cell: ({ row }) => {
          const goal = row.original;
          const statusMeta = GOAL_STATUS_META[goal.status];
          return (
            <select
              aria-label={`${goal.title} 状态`}
              value={goal.status}
              onChange={(e) =>
                onUpdateGoal(goal.id, { status: e.target.value as GoalStatus })
              }
              className={`w-full h-10 px-2 bg-transparent text-xs font-medium focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring cursor-pointer ${statusMeta.textColor}`}
            >
              <option value="planned">规划中</option>
              <option value="in_progress">进行中</option>
              <option value="at_risk">风险滞后</option>
              <option value="completed">已完成</option>
            </select>
          );
        },
        }),
        goalColumnHelper.accessor('progressPct', {
          id: 'progressPct',
          header: '进度 %',
          size: 86,
          aggregationFn: 'mean',
          enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <div className="relative h-10 flex items-center px-2">
              <input
                type="number"
                min={0}
                max={100}
                aria-label={`${goal.title} 进度百分比`}
                value={goal.progressPct}
                onChange={(e) =>
                  onUpdateGoal(goal.id, { progressPct: Number(e.target.value || 0) })
                }
                className="w-full bg-transparent text-right font-mono-tabular font-semibold text-text-primary focus:outline-none focus:bg-background-primary-default pr-3"
              />
              <span className="text-[11px] font-mono-tabular text-text-tertiary pointer-events-none">
                %
              </span>
              <div className="absolute left-0 right-0 bottom-0 h-0.5 bg-background-tertiary-default">
                <div
                  className={`h-full ${
                    goal.status === 'completed'
                      ? 'bg-state-success-text'
                      : goal.status === 'at_risk'
                      ? 'bg-text-error-primary'
                      : 'bg-accent-600'
                  }`}
                  style={{ width: `${goal.progressPct}%` }}
                />
              </div>
            </div>
          );
        },
        }),
        goalColumnHelper.accessor('dueDate', {
          id: 'dueDate',
          header: '截止',
          size: 74,
        enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <input
              type="text"
              aria-label={`${goal.title} 截止日期`}
              value={goal.dueDate}
              onChange={(e) => onUpdateGoal(goal.id, { dueDate: e.target.value })}
              className="w-full h-10 px-2 text-center font-mono-tabular text-text-secondary bg-transparent focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring"
            />
          );
        },
        }),
        goalColumnHelper.accessor((row) => row.keyResults.length, {
          id: 'keyResults',
          header: '拆解项',
          size: 84,
          enableGrouping: false,
          cell: ({ row }) => {
            const goal = row.original;
            const doneKrs = goal.keyResults.filter((kr) => kr.done).length;
            return (
              <button
                type="button"
                onClick={() => setActiveKrGoalId(goal.id)}
                className="w-full h-10 inline-flex items-center justify-center gap-1 font-mono-tabular text-xs text-text-secondary hover:text-accent-600 hover:bg-accent-50/50 transition-colors cursor-pointer"
                title="查看与编辑关键拆解项"
              >
                <ListChecks className="w-3.5 h-3.5 text-text-tertiary" />
                <span>
                  {goal.keyResults.length > 0
                    ? `${doneKrs}/${goal.keyResults.length}`
                    : '+ 拆解'}
                </span>
              </button>
            );
          },
        }),
        goalColumnHelper.display({
          id: 'actions',
          header: '操作',
          size: 72,
          enableSorting: false,
          enableHiding: false,
          enableResizing: false,
          enableGrouping: false,
        cell: ({ row }) => {
          const goal = row.original;
          return (
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onLocateInCockpit(
                    goal.projectId
                      ? { type: 'project', id: goal.projectId }
                      : { type: goal.ownerType, id: goal.ownerId },
                    'isometric',
                  )
                }
                title="在 2.5D 驾驶舱定位"
                aria-label={`在驾驶舱定位 ${goal.title}`}
                className="p-1 text-accent-600 hover:bg-accent-50 rounded cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onBulkDeleteGoals([goal.id])}
                title="删除此行"
                aria-label={`删除 ${goal.title}`}
                className="p-1 text-text-tertiary hover:text-text-error-primary hover:bg-background-tertiary-error/60 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
        }),
      ]),
    [members, aiAgents, projects, monthlyGoalsAll, onUpdateGoal, onBulkDeleteGoals, onLocateInCockpit],
  );

  const table = useTable({
    features: goalTableFeatures,
    data: tableData,
    columns,
    getRowId: (row) => row.id,
    columnResizeMode: 'onChange',
    groupedColumnMode: false,
    enableRowSelection: (row) => !row.getIsGrouped(),
    autoResetExpanded: false,
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue || '')
        .trim()
        .toLowerCase();
      if (!q) return true;
      const r = row.original;
      return (
        r.title.toLowerCase().includes(q) ||
        r.targetLabel.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.projectName.toLowerCase().includes(q) ||
        r.periodLabel.toLowerCase().includes(q)
      );
    },
    state: {
      grouping,
      expanded,
      sorting,
      columnVisibility,
      rowSelection,
      globalFilter: searchQuery,
    },
    onGroupingChange: setGrouping,
    onExpandedChange: setExpanded,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setSearchQuery,
  });

  const handleGroupModeChange = (mode: GroupByMode) => {
    setGroupBy(mode);
    setGrouping(mode === 'none' ? [] : [mode]);
    setExpanded(true);
  };

  // Safe group expand toggle (avoids spreading boolean `true`)
  const toggleGroupRow = (rowId: string) => {
    setExpanded((prev) => {
      if (prev === true) {
        const next: Record<string, boolean> = {};
        for (const r of table.getRowModel().rows) {
          if (r.getIsGrouped()) {
            next[r.id] = r.id !== rowId;
          }
        }
        return next;
      }
      return { ...prev, [rowId]: !prev[rowId] };
    });
  };

  const openContextMenuState = (next: TableContextMenuState) => {
    onCloseGlobalContextMenu?.();
    contextMenuOpenedAtRef.current = Date.now();
    openScrollYRef.current = window.scrollY;
    setIsFieldMenuOpen(false);
    setContextMenu(next);
  };

  useEffect(() => {
    if (!contextMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        if (e.button === 2) return;
        setContextMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    const handleWheel = (e: WheelEvent) => {
      if (Date.now() - contextMenuOpenedAtRef.current < 180) return;
      if (contextMenuRef.current && contextMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setContextMenu(null);
    };
    const handleWindowScroll = () => {
      if (Date.now() - contextMenuOpenedAtRef.current < 180) return;
      if (Math.abs(window.scrollY - openScrollYRef.current) > 24) {
        setContextMenu(null);
      }
    };
    const handleResize = () => setContextMenu(null);

    window.addEventListener('mousedown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleWindowScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, [contextMenu]);

  useLayoutEffect(() => {
    if (!contextMenu || !contextMenuRef.current) return;
    const el = contextMenuRef.current;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const rect = el.getBoundingClientRect();
    const pad = 12;

    let nextX = contextMenu.x;
    if (nextX + rect.width > vw - pad) {
      nextX =
        contextMenu.x - rect.width >= pad
          ? contextMenu.x - rect.width
          : Math.max(pad, vw - rect.width - pad);
    }
    nextX = Math.max(pad, nextX);

    let nextY = contextMenu.y;
    if (nextY + rect.height > vh - pad) {
      nextY =
        contextMenu.y - rect.height >= pad
          ? contextMenu.y - rect.height
          : Math.max(pad, vh - rect.height - pad);
    }
    nextY = Math.max(pad, nextY);

    el.style.left = `${nextX}px`;
    el.style.top = `${nextY}px`;
  }, [contextMenu]);

  const clampMenuPos = (clientX: number, clientY: number, estHeight: number) => {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const menuWidth = 244;
    const maxX = Math.max(12, vw - menuWidth - 12);
    const maxY = Math.max(12, vh - estHeight - 12);
    return {
      x: Math.max(12, Math.min(clientX, maxX)),
      y: Math.max(12, Math.min(clientY, maxY)),
    };
  };

  const getGroupableModeForColumn = (columnId: string): GroupByMode | null => {
    if (
      columnId === 'periodKey' ||
      columnId === 'ownerKey' ||
      columnId === 'projectKey' ||
      columnId === 'status'
    ) {
      return columnId;
    }
    return null;
  };

  const leafRows = table.getFilteredRowModel().flatRows.filter((r) => !r.getIsGrouped());
  const selectedGoalIds = table
    .getSelectedRowModel()
    .flatRows.filter((r) => !r.getIsGrouped())
    .map((r) => r.original.id);

  const kpi = useMemo(() => {
    const rows = leafRows.map((r) => r.original);
    const monthly = rows.filter((g) => g.cadence === 'monthly');
    const weekly = rows.filter((g) => g.cadence === 'weekly');
    const probation = rows.filter((g) => g.cadence === 'probation');
    const monthlyAvg =
      monthly.length > 0
        ? Math.round(monthly.reduce((s, g) => s + g.progressPct, 0) / monthly.length)
        : 0;
    const weeklyDone = weekly.filter((g) => g.status === 'completed').length;
    const probationAvg =
      probation.length > 0
        ? Math.round(probation.reduce((s, g) => s + g.progressPct, 0) / probation.length)
        : 0;
    const atRiskCount = rows.filter((g) => g.status === 'at_risk').length;
    return {
      total: rows.length,
      completed: rows.filter((g) => g.status === 'completed').length,
      monthlyCount: monthly.length,
      monthlyAvg,
      weeklyCount: weekly.length,
      weeklyDone,
      probationCount: probation.length,
      probationAvg,
      atRiskCount,
    };
  }, [leafRows]);

  const resolveGroupDisplay = (
    columnId: string | undefined,
    value: unknown,
    firstLeaf?: GoalTableRow,
  ): { title: string; presetPatch: Partial<WorkGoal> } => {
    const valStr = String(value ?? '');
    if (columnId === 'periodKey') {
      const opt = ALL_PERIOD_OPTIONS.find((o) => o.key === valStr);
      const cadence: GoalCadence = opt?.cadence ?? firstLeaf?.cadence ?? 'weekly';
      const label = opt?.label ?? firstLeaf?.periodLabel ?? valStr;
      return {
        title: `${GOAL_CADENCE_META[cadence].label} · ${label}`,
        presetPatch: { cadence, periodKey: valStr, periodLabel: label },
      };
    }
    if (columnId === 'ownerKey') {
      const [oType, oId] = valStr.split('::');
      const ownerType: GoalOwnerType = oType === 'agent' ? 'agent' : 'member';
      return {
        title: firstLeaf?.ownerName ?? resolveOwnerName(ownerType, oId),
        presetPatch: { ownerType, ownerId: oId },
      };
    }
    if (columnId === 'projectKey') {
      return {
        title: firstLeaf?.projectName ?? '全局 / 跨区目标',
        presetPatch: { projectId: valStr === '__global__' ? undefined : valStr },
      };
    }
    if (columnId === 'status') {
      const st = valStr as GoalStatus;
      return {
        title: GOAL_STATUS_META[st]?.label ?? valStr,
        presetPatch: { status: st },
      };
    }
    return { title: valStr, presetPatch: {} };
  };

  const handleGroupQuickInsert = (presetPatch: Partial<WorkGoal>) => {
    const cadence = presetPatch.cadence ?? quickCadence;
    const periodKey =
      presetPatch.periodKey ?? getPeriodOptionsByCadence(cadence)[0].key;
    onAddGoalsBatch([
      {
        cadence,
        periodKey,
        periodLabel: resolvePeriodLabel(cadence, periodKey),
        title: '新建核心工作目标（点击直接编辑）',
        targetLabel: '填写量化验收标准',
        ownerType: presetPatch.ownerType ?? 'member',
        ownerId: presetPatch.ownerId ?? members[0]?.id ?? 'fde-chuke',
        projectId: presetPatch.projectId ?? projects[0]?.id,
        priority: '中',
        status: presetPatch.status ?? 'planned',
        progressPct: presetPatch.status === 'completed' ? 100 : 0,
        dueDate: getDefaultDueDateByCadence(cadence),
        keyResults: [],
      },
    ]);
  };

  const handleQuickAddRow = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!quickTitle.trim()) {
      quickTitleInputRef.current?.focus();
      return;
    }
    const [ownerTypeRaw, ownerIdRaw] = quickOwnerComposite.split('::');
    const ownerType: GoalOwnerType = ownerTypeRaw === 'agent' ? 'agent' : 'member';
    onAddGoalsBatch([
      {
        cadence: quickCadence,
        periodKey: quickPeriodKey,
        periodLabel: resolvePeriodLabel(quickCadence, quickPeriodKey),
        title: quickTitle.trim(),
        targetLabel: quickTarget.trim() || '按期完成核心交付并验收',
        ownerType,
        ownerId: ownerIdRaw || members[0]?.id || 'fde-chuke',
        projectId: quickProjectId || undefined,
        parentMonthlyGoalId:
          quickCadence === 'weekly' && quickParentMonthlyId
            ? quickParentMonthlyId
            : undefined,
        priority: quickPriority,
        status: 'in_progress',
        progressPct: 0,
        dueDate: quickDueDate.trim() || getDefaultDueDateByCadence(quickCadence),
        keyResults: [],
      },
    ]);
    setQuickTitle('');
    setQuickTarget('');
    quickTitleInputRef.current?.focus();
  };

  const parsedBatchPreview = useMemo(() => {
    const lines = pasteRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const [defOwnerTypeRaw, defOwnerIdRaw] = pasteDefaultOwner.split('::');
    const defOwnerType: GoalOwnerType = defOwnerTypeRaw === 'agent' ? 'agent' : 'member';
    const defOwnerId = defOwnerIdRaw || members[0]?.id || 'fde-chuke';

    return lines.map((line) => {
      const parts = line.includes('\t')
        ? line.split('\t').map((p) => p.trim())
        : line.includes('|')
        ? line.split('|').map((p) => p.trim())
        : [line];
      const title = parts[0] ?? '';
      const targetLabel = parts[1] || '按期完成并验收';
      const ownerToken = parts[2] || '';
      const dueDate = parts[3] || getDefaultDueDateByCadence(pasteCadence);

      let resolvedOwnerType = defOwnerType;
      let resolvedOwnerId = defOwnerId;
      if (ownerToken) {
        const matchedMember = members.find((m) => ownerToken.includes(m.name));
        const matchedAgent = aiAgents.find((a) => ownerToken.includes(a.name));
        if (matchedAgent) {
          resolvedOwnerType = 'agent';
          resolvedOwnerId = matchedAgent.id;
        } else if (matchedMember) {
          resolvedOwnerType = 'member';
          resolvedOwnerId = matchedMember.id;
        }
      }

      return {
        cadence: pasteCadence,
        periodKey: pastePeriodKey,
        periodLabel: resolvePeriodLabel(pasteCadence, pastePeriodKey),
        title,
        targetLabel,
        ownerType: resolvedOwnerType,
        ownerId: resolvedOwnerId,
        projectId: pasteDefaultProject || undefined,
        priority: '高' as TaskPriority,
        status: 'planned' as GoalStatus,
        progressPct: 0,
        dueDate,
        keyResults: [],
      };
    });
  }, [
    pasteRawText,
    pasteCadence,
    pastePeriodKey,
    pasteDefaultOwner,
    pasteDefaultProject,
    members,
    aiAgents,
  ]);

  const handleConfirmBatchPaste = () => {
    const valid = parsedBatchPreview.filter((row) => row.title.trim().length > 0);
    if (valid.length === 0) return;
    onAddGoalsBatch(valid);
    setPasteRawText('');
    setIsBatchPasteOpen(false);
  };

  const handleExportCsv = () => {
    const rowsToExport = leafRows.map((r) => r.original);
    const header = [
      '周期',
      '时间段',
      '核心工作内容',
      '量化验收标准',
      '主责人',
      '关联项目',
      '优先级',
      '状态',
      '进度(%)',
      '截止日期',
      '拆解项完成数',
    ];
    const escapeCell = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const rows = rowsToExport.map((g) => {
      const ownerName = resolveOwnerName(g.ownerType, g.ownerId);
      const projName = g.projectId ? projectMap.get(g.projectId)?.name ?? '' : '全局';
      const doneKrs = g.keyResults.filter((kr) => kr.done).length;
      return [
        GOAL_CADENCE_META[g.cadence].label,
        g.periodLabel,
        g.title,
        g.targetLabel,
        ownerName,
        projName,
        g.priority,
        GOAL_STATUS_META[g.status].label,
        g.progressPct,
        g.dueDate,
        `${doneKrs}/${g.keyResults.length}`,
      ]
        .map(escapeCell)
        .join(',');
    });
    const csvContent = '\uFEFF' + [header.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FDE_目标管理多维表_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`已导出 ${rowsToExport.length} 条目标记录为 CSV 表格`);
  };

  const activeKrGoal = useMemo(
    () => (activeKrGoalId ? goals.find((g) => g.id === activeKrGoalId) ?? null : null),
    [goals, activeKrGoalId],
  );

  const visibleLeafColumns = table.getVisibleLeafColumns();
  const visibleRows = table.getRowModel().rows;

  return (
    <div className="space-y-4" data-testid="goals-management-view">
      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-background-primary-default border border-border-button-default rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
        <div className="p-4">
          <div className="text-xs text-text-tertiary">当前视图目标</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {kpi.total} 行
            </span>
            <span
              className={`text-xs font-mono-tabular font-medium ${
                kpi.atRiskCount > 0 ? 'text-text-error-primary' : 'text-state-success-text'
              }`}
            >
              完成 {kpi.completed} · 风险 {kpi.atRiskCount}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">周目标</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {kpi.weeklyCount} 项
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              达成 {kpi.weeklyDone}/{kpi.weeklyCount}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">月目标</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-text-primary">
              {kpi.monthlyCount} 项
            </span>
            <span className="text-xs font-mono-tabular text-accent-600 font-medium">
              均值 {kpi.monthlyAvg}%
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-text-tertiary">试用期目标</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-status-yellow-text">
              {kpi.probationCount} 项
            </span>
            <span className="text-xs font-mono-tabular text-text-tertiary">
              均进度 {kpi.probationAvg}%
            </span>
          </div>
        </div>
      </div>

      {/* Bitable Toolbar (TanStack Grouping + Field Config + Batch Operations) */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Grouping + Cadence */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
              role="tablist"
              aria-label="多维表分组维度"
            >
              {(
                [
                  { id: 'periodKey', label: '按周期' },
                  { id: 'ownerKey', label: '按负责人' },
                  { id: 'projectKey', label: '按项目' },
                  { id: 'status', label: '按状态' },
                  { id: 'none', label: '平铺全表' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={groupBy === tab.id}
                  onClick={() => handleGroupModeChange(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupBy === tab.id
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
              role="tablist"
              aria-label="目标周期筛选"
            >
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'weekly', label: '周目标' },
                  { id: 'monthly', label: '月目标' },
                  { id: 'probation', label: '试用期' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={cadenceFilter === c.id}
                  onClick={() => {
                    setCadenceFilter(c.id);
                    setPeriodFilter('all');
                    if (c.id !== 'all') {
                      setQuickCadence(c.id);
                      setQuickPeriodKey(getPeriodOptionsByCadence(c.id)[0].key);
                      setQuickDueDate(getDefaultDueDateByCadence(c.id));
                    }
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cadenceFilter === c.id
                      ? 'bg-background-primary-default text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Field Visibility + Batch Actions */}
          <div className="flex flex-wrap items-center gap-2 relative">
            <div className="relative">
              <button
                type="button"
                aria-expanded={isFieldMenuOpen}
                onClick={() => setIsFieldMenuOpen((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-secondary-default border border-border-button-default hover:bg-background-tertiary-default rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-text-tertiary" />
                <span>字段配置</span>
              </button>

              {isFieldMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-52 bg-background-primary-default border border-border-button-default rounded-lg shadow-xl p-2 z-30 space-y-1"
                  onMouseLeave={() => setIsFieldMenuOpen(false)}
                >
                  <div className="px-2 py-1 text-[11px] font-semibold text-text-tertiary border-b border-separator-border flex items-center justify-between">
                    <span>显示字段</span>
                    <button
                      type="button"
                      onClick={() => {
                        table.resetColumnVisibility();
                        table.resetColumnSizing();
                      }}
                      className="text-accent-600 hover:underline font-normal cursor-pointer"
                    >
                      重置默认
                    </button>
                  </div>
                  {table
                    .getAllLeafColumns()
                    .filter((col) => col.getCanHide())
                    .map((col) => (
                      <label
                        key={col.id}
                        className="flex items-center gap-2 px-2 py-1 text-xs text-text-secondary hover:bg-background-secondary-default rounded cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={col.getIsVisible()}
                          onChange={col.getToggleVisibilityHandler()}
                          className="rounded border-border-button-hover text-accent-600 cursor-pointer"
                        />
                        <span>
                          {typeof col.columnDef.header === 'string'
                            ? col.columnDef.header
                            : col.id}
                        </span>
                      </label>
                    ))}
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="focus-quick-row-btn"
              onClick={() => quickTitleInputRef.current?.focus()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增一行</span>
            </button>

            <button
              type="button"
              data-testid="open-batch-paste-btn"
              onClick={() => setIsBatchPasteOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-primary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-accent-600" />
              <span>批量粘贴录入</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-text-secondary bg-background-secondary-default border border-border-button-default hover:bg-background-tertiary-default rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>导出 CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Strip + Bulk Selection Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-separator-border">
          <div className="flex flex-wrap items-center gap-2">
            <InputBase
              type="text"
              size="small"
              aria-label="筛选表格内容"
              leadingIcon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="筛选工作内容、标准、负责人..."
              fieldClassName="w-52"
            />

            <select
              aria-label="按时间段筛选"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="all">全部时间段</option>
              {(cadenceFilter === 'all'
                ? ALL_PERIOD_OPTIONS
                : getPeriodOptionsByCadence(cadenceFilter)
              ).map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="按负责人筛选"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="all">全部负责人</option>
              <optgroup label="人类 FDE">
                {members.map((m) => (
                  <option key={m.id} value={`member::${m.id}`}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="AI Agent">
                {aiAgents.map((a) => (
                  <option key={a.id} value={`agent::${a.id}`}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            </select>

            <select
              aria-label="按状态筛选"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | GoalStatus)}
              className="px-2.5 py-1.5 text-xs text-text-secondary bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:border-accent-600 cursor-pointer"
            >
              <option value="all">全部状态</option>
              <option value="in_progress">进行中</option>
              <option value="at_risk">风险滞后</option>
              <option value="planned">规划中</option>
              <option value="completed">已完成</option>
            </select>

            {sorting.length > 0 && (
              <button
                type="button"
                onClick={() => setSorting([])}
                className="px-2 py-1 text-xs text-accent-600 hover:text-accent-800 cursor-pointer whitespace-nowrap"
              >
                清除排序
              </button>
            )}
          </div>

          {selectedGoalIds.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-accent-50 border border-accent-200 text-xs"
              data-testid="bulk-goal-toolbar"
            >
              <span className="font-semibold font-mono-tabular text-accent-900">
                已选 {selectedGoalIds.length} 行
              </span>

              <select
                aria-label="批量修改状态"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  onBulkUpdateGoals(selectedGoalIds, {
                    status: e.target.value as GoalStatus,
                  });
                }}
                className="px-2 py-1 bg-background-primary-default border border-accent-200 rounded text-xs text-text-primary cursor-pointer"
              >
                <option value="">批量改状态…</option>
                <option value="planned">设为 规划中</option>
                <option value="in_progress">设为 进行中</option>
                <option value="at_risk">设为 风险滞后</option>
                <option value="completed">设为 已完成</option>
              </select>

              <select
                aria-label="批量指派负责人"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const [oType, oId] = e.target.value.split('::');
                  onBulkUpdateGoals(selectedGoalIds, {
                    ownerType: oType === 'agent' ? 'agent' : 'member',
                    ownerId: oId,
                  });
                }}
                className="px-2 py-1 bg-background-primary-default border border-accent-200 rounded text-xs text-text-primary cursor-pointer"
              >
                <option value="">批量改负责人…</option>
                <optgroup label="人类 FDE">
                  {members.map((m) => (
                    <option key={m.id} value={`member::${m.id}`}>
                      指派 {m.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="AI Agent">
                  {aiAgents.map((a) => (
                    <option key={a.id} value={`agent::${a.id}`}>
                      指派 {a.name}
                    </option>
                  ))}
                </optgroup>
              </select>

              <select
                aria-label="批量调整时间段"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const opt = ALL_PERIOD_OPTIONS.find((p) => p.key === e.target.value);
                  if (!opt) return;
                  onBulkUpdateGoals(selectedGoalIds, {
                    cadence: opt.cadence,
                    periodKey: opt.key,
                    periodLabel: opt.label,
                  });
                }}
                className="px-2 py-1 bg-background-primary-default border border-accent-200 rounded text-xs text-text-primary cursor-pointer"
              >
                <option value="">批量移至时间段…</option>
                {ALL_PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onDuplicateGoals(selectedGoalIds)}
                className="inline-flex items-center gap-1 px-2 py-1 bg-background-primary-default border border-accent-200 hover:bg-accent-100 rounded text-text-primary cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>复制行</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onBulkDeleteGoals(selectedGoalIds);
                  setRowSelection({});
                }}
                className="inline-flex items-center gap-1 px-2 py-1 bg-background-primary-default border border-border-error-default/50 hover:bg-background-tertiary-error/60 text-text-error-primary rounded cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>批量删除</span>
              </button>

              <button
                type="button"
                onClick={() => setRowSelection({})}
                className="text-accent-700 hover:text-accent-900 underline cursor-pointer ml-1"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TanStack Table Multi-Dimensional Grid */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="text-left border-collapse table-fixed"
            style={{ width: table.getCenterTotalSize() }}
          >
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className="bg-background-secondary-default border-b border-border-button-default text-[11px] font-semibold text-text-secondary h-9"
                >
                  {headerGroup.headers.map((header) => {
                    const isStickySelect = header.column.id === 'select';
                    const isStickyNum = header.column.id === 'rowNum';
                    const canSort = header.column.getCanSort();
                    const sortedDir = header.column.getIsSorted();
                    const headerLabel =
                      typeof header.column.columnDef.header === 'string'
                        ? header.column.columnDef.header
                        : header.column.id;
                    return (
                      <th
                        key={header.id}
                        style={{ width: header.getSize() }}
                        onContextMenu={(e) => {
                          if (header.isPlaceholder || header.column.id === 'select' || header.column.id === 'rowNum') {
                            return;
                          }
                          e.preventDefault();
                          e.stopPropagation();
                          openContextMenuState({
                            kind: 'header',
                            x: e.clientX,
                            y: e.clientY,
                            columnId: header.column.id,
                            label: headerLabel,
                            canSort,
                            sortedDir,
                            canHide: header.column.getCanHide(),
                            canResize: header.column.getCanResize(),
                            groupableMode: getGroupableModeForColumn(header.column.id),
                          });
                        }}
                        className={`relative px-2 border-r border-border-button-default select-none ${
                          isStickySelect
                            ? 'sticky left-0 z-20 bg-background-secondary-default'
                            : isStickyNum
                            ? 'sticky left-[38px] z-20 bg-background-secondary-default'
                            : ''
                        }`}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="w-full flex items-center justify-between gap-1 text-left hover:text-text-primary cursor-pointer"
                          >
                            <span className="truncate">
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                            </span>
                            {sortedDir === 'asc' ? (
                              <ArrowUp className="w-3 h-3 text-accent-600 shrink-0" />
                            ) : sortedDir === 'desc' ? (
                              <ArrowDown className="w-3 h-3 text-accent-600 shrink-0" />
                            ) : (
                              <ArrowUpDown className="w-3 h-3 text-text-disabled shrink-0" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}

                        {header.column.getCanResize() && (
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            className={`absolute right-0 top-0 h-full w-1.5 cursor-col-resize select-none touch-none ${
                              header.column.getIsResizing()
                                ? 'bg-accent-600'
                                : 'hover:bg-accent-400/60'
                            }`}
                            title="拖拽调整列宽"
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>

            <tbody className="text-xs">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleLeafColumns.length}
                    className="py-10 text-center text-xs text-text-tertiary border-b border-border-button-default"
                  >
                    当前筛选条件下暂无目标行，可直接在下方末行快速填写，或清空筛选条件
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
                  if (row.getIsGrouped()) {
                    const firstLeaf = row.getLeafRows()[0]?.original;
                    const { title, presetPatch } = resolveGroupDisplay(
                      row.groupingColumnId,
                      row.groupingValue,
                      firstLeaf,
                    );
                    const leafList = row.getLeafRows().map((r) => r.original);
                    const avgPct =
                      leafList.length > 0
                        ? Math.round(
                            leafList.reduce((s, r) => s + r.progressPct, 0) / leafList.length,
                          )
                        : 0;
                    const isExpanded = row.getIsExpanded();

                    return (
                      <tr
                        key={row.id}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openContextMenuState({
                            kind: 'group',
                            x: e.clientX,
                            y: e.clientY,
                            rowId: row.id,
                            title,
                            isExpanded,
                            leafGoalIds: leafList.map((item) => item.id),
                            presetPatch,
                          });
                        }}
                        className="bg-background-tertiary-default/80 border-b border-border-button-default h-9"
                      >
                        <td colSpan={visibleLeafColumns.length} className="px-3">
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => toggleGroupRow(row.id)}
                              className="inline-flex items-center gap-2 font-semibold text-xs text-text-primary cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-text-tertiary" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
                              )}
                              <span>{title}</span>
                              <span className="font-mono-tabular text-[11px] font-normal text-text-tertiary">
                                {leafList.length} 行 · 均进度 {avgPct}%
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleGroupQuickInsert(presetPatch)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-600 hover:text-accent-800 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <span>在此组新增行</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  const isChecked = row.getIsSelected();
                  const isContextActive =
                    contextMenu?.kind === 'row' && contextMenu.goalId === row.original.id;
                  return (
                    <tr
                      key={row.id}
                      data-goal-id={row.original.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openContextMenuState({
                          kind: 'row',
                          x: e.clientX,
                          y: e.clientY,
                          goalId: row.original.id,
                        });
                      }}
                      className={`border-b border-border-button-default h-10 transition-colors ${
                        isContextActive
                          ? 'bg-accent-50/80 ring-1 ring-inset ring-border-focus-ring'
                          : isChecked
                          ? 'bg-accent-50/55'
                          : 'hover:bg-background-secondary-default/70'
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isStickySelect = cell.column.id === 'select';
                        const isStickyNum = cell.column.id === 'rowNum';
                        return (
                          <td
                            key={cell.id}
                            style={{ width: cell.column.getSize() }}
                            className={`p-0 border-r border-border-button-default ${
                              isStickySelect
                                ? `sticky left-0 z-10 ${isChecked ? 'bg-accent-50' : 'bg-background-primary-default'}`
                                : isStickyNum
                                ? `sticky left-[38px] z-10 ${isChecked ? 'bg-accent-50' : 'bg-background-primary-default'}`
                                : ''
                            }`}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}

              {/* Bottom Continuous Quick-Add Row (auto-aligns with visible TanStack columns) */}
              <tr
                className="bg-background-secondary-default/95 border-t-2 border-border-button-default h-10"
                data-testid="quick-add-goal-row"
              >
                {visibleLeafColumns.map((col) => {
                  const id = col.id;
                  if (id === 'select') {
                    return (
                      <td
                        key={id}
                        style={{ width: col.getSize() }}
                        className="px-2 text-center border-r border-border-button-default sticky left-0 z-10 bg-background-secondary-default"
                      >
                        <Plus className="w-3.5 h-3.5 text-accent-600 mx-auto" />
                      </td>
                    );
                  }
                  if (id === 'rowNum') {
                    return (
                      <td
                        key={id}
                        style={{ width: col.getSize() }}
                        className="px-2 text-center border-r border-border-button-default sticky left-[38px] z-10 bg-background-secondary-default font-mono-tabular text-[11px] text-accent-600 font-semibold"
                      >
                        +
                      </td>
                    );
                  }
                  if (id === 'cadence') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <select
                          aria-label="新增行周期"
                          value={quickCadence}
                          onChange={(e) => {
                            const next = e.target.value as GoalCadence;
                            setQuickCadence(next);
                            setQuickPeriodKey(getPeriodOptionsByCadence(next)[0].key);
                            setQuickDueDate(getDefaultDueDateByCadence(next));
                          }}
                          className="w-full h-10 px-2 bg-transparent text-xs font-medium text-text-primary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                        >
                          <option value="weekly">周目标</option>
                          <option value="monthly">月目标</option>
                          <option value="probation">试用期</option>
                        </select>
                      </td>
                    );
                  }
                  if (id === 'periodKey') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <select
                          aria-label="新增行时间段"
                          value={quickPeriodKey}
                          onChange={(e) => setQuickPeriodKey(e.target.value)}
                          className="w-full h-10 px-2 bg-transparent text-xs text-text-secondary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                        >
                          {getPeriodOptionsByCadence(quickCadence).map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  }
                  if (id === 'title') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <input
                          ref={quickTitleInputRef}
                          type="text"
                          data-testid="quick-add-title-input"
                          aria-label="快速填写核心工作内容"
                          value={quickTitle}
                          onChange={(e) => setQuickTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddRow();
                            }
                          }}
                          placeholder="输入目标内容，按 Enter 连续新增…"
                          className="w-full h-10 px-2.5 bg-background-primary-default/85 text-xs text-text-primary placeholder:text-text-tertiary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring"
                        />
                      </td>
                    );
                  }
                  if (id === 'targetLabel') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <input
                          type="text"
                          aria-label="快速填写量化验收标准"
                          value={quickTarget}
                          onChange={(e) => setQuickTarget(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddRow();
                            }
                          }}
                          placeholder="量化验收标准（可选）"
                          className="w-full h-10 px-2.5 bg-background-primary-default/85 text-xs text-text-secondary placeholder:text-text-tertiary focus:outline-none focus:bg-background-primary-default focus:ring-1 focus:ring-inset focus:ring-border-focus-ring"
                        />
                      </td>
                    );
                  }
                  if (id === 'ownerKey') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <select
                          aria-label="新增行主责人"
                          value={quickOwnerComposite}
                          onChange={(e) => setQuickOwnerComposite(e.target.value)}
                          className="w-full h-10 px-2 bg-transparent text-xs text-text-primary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                        >
                          <optgroup label="人类 FDE">
                            {members.map((m) => (
                              <option key={m.id} value={`member::${m.id}`}>
                                {m.name}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="AI Agent">
                            {aiAgents.map((a) => (
                              <option key={a.id} value={`agent::${a.id}`}>
                                {a.name} (AI)
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </td>
                    );
                  }
                  if (id === 'projectKey') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <select
                          aria-label="新增行关联项目"
                          value={quickProjectId}
                          onChange={(e) => setQuickProjectId(e.target.value)}
                          className="w-full h-10 px-2 bg-transparent text-xs text-text-secondary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                        >
                          <option value="">全局 / 无</option>
                          {projects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} · {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  }
                  if (id === 'parentMonthlyGoalId') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        {quickCadence === 'weekly' ? (
                          <select
                            aria-label="新增行承接月目标"
                            value={quickParentMonthlyId}
                            onChange={(e) => setQuickParentMonthlyId(e.target.value)}
                            className="w-full h-10 px-2 bg-transparent text-xs text-text-secondary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                          >
                            <option value="">不关联月目标</option>
                            {monthlyGoalsAll.map((mg) => (
                              <option key={mg.id} value={mg.id}>
                                {mg.title}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="px-2.5 text-text-disabled select-none">—</div>
                        )}
                      </td>
                    );
                  }
                  if (id === 'priority') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <select
                          aria-label="新增行优先级"
                          value={quickPriority}
                          onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                          className="w-full h-10 px-2 bg-transparent text-xs text-text-primary focus:outline-none focus:bg-background-primary-default cursor-pointer"
                        >
                          <option value="高">高</option>
                          <option value="中">中</option>
                          <option value="常规">常规</option>
                        </select>
                      </td>
                    );
                  }
                  if (id === 'status') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="px-2.5 border-r border-border-button-default text-text-tertiary">
                        进行中
                      </td>
                    );
                  }
                  if (id === 'progressPct') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="px-2.5 border-r border-border-button-default text-right font-mono-tabular text-text-tertiary">
                        0%
                      </td>
                    );
                  }
                  if (id === 'dueDate') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="p-0 border-r border-border-button-default">
                        <input
                          type="text"
                          aria-label="新增行截止日期"
                          value={quickDueDate}
                          onChange={(e) => setQuickDueDate(e.target.value)}
                          className="w-full h-10 px-2 text-center font-mono-tabular text-text-secondary bg-transparent focus:outline-none focus:bg-background-primary-default"
                        />
                      </td>
                    );
                  }
                  if (id === 'keyResults') {
                    return (
                      <td key={id} style={{ width: col.getSize() }} className="px-2 text-center border-r border-border-button-default text-text-disabled">
                        —
                      </td>
                    );
                  }
                  return (
                    <td key={id} style={{ width: col.getSize() }} className="px-1.5 text-center">
                      <button
                        type="button"
                        data-testid="quick-add-submit-btn"
                        onClick={() => handleQuickAddRow()}
                        className="w-full py-1 px-1.5 text-[11px] font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded transition-colors cursor-pointer whitespace-nowrap"
                      >
                        添加
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Key Results Slide-Over Drawer */}
      {activeKrGoal && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/30"
          role="dialog"
          aria-modal="true"
          aria-label="关键拆解项管理"
          onClick={() => setActiveKrGoalId(null)}
        >
          <div
            className="w-full max-w-md bg-background-primary-default h-full border-l border-border-button-default shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border-button-default flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-tabular text-text-tertiary">
                  {activeKrGoal.periodLabel} ·{' '}
                  {resolveOwnerName(activeKrGoal.ownerType, activeKrGoal.ownerId)}
                  {activeKrGoal.sourceRequirementCode
                    ? ` · 来源需求 ${activeKrGoal.sourceRequirementCode}`
                    : ''}
                </div>
                <h3 className="mt-1 text-sm font-semibold text-text-primary leading-snug">
                  {activeKrGoal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveKrGoalId(null)}
                aria-label="关闭拆解项抽屉"
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-tertiary">拆解完成度（勾选自动同步表格进度）</span>
                <span className="font-mono-tabular font-semibold text-accent-600">
                  {activeKrGoal.progressPct}%
                </span>
              </div>

              <div className="divide-y divide-separator-border border border-border-button-default rounded-lg">
                {activeKrGoal.keyResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-text-tertiary">
                    暂无子任务或拆解项，在下方输入即可快速添加
                  </div>
                ) : (
                  activeKrGoal.keyResults.map((kr) => (
                    <div
                      key={kr.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-background-secondary-default"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleKeyResult(activeKrGoal.id, kr.id)}
                        className="flex items-start gap-2.5 text-left text-xs flex-1 min-w-0 cursor-pointer"
                      >
                        {kr.done ? (
                          <CheckSquare className="w-4 h-4 text-state-success-text shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-text-tertiary shrink-0 mt-0.5" />
                        )}
                        <span
                          className={
                            kr.done ? 'line-through text-text-tertiary' : 'text-text-primary'
                          }
                        >
                          {kr.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteKeyResult(activeKrGoal.id, kr.id)}
                        aria-label={`移除拆解项 ${kr.title}`}
                        className="p-1 text-text-tertiary hover:text-text-error-primary rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newKrText.trim()) return;
                  onAddKeyResult(activeKrGoal.id, newKrText.trim());
                  setNewKrText('');
                  newKrInputRef.current?.focus();
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={newKrInputRef}
                  type="text"
                  value={newKrText}
                  onChange={(e) => setNewKrText(e.target.value)}
                  placeholder="输入子任务或拆解动作，按 Enter 添加..."
                  className="flex-1 px-3 py-2 text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  添加
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Batch Paste / Multi-Row Import Modal */}
      {isBatchPasteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-paste-title"
          onClick={() => setIsBatchPasteOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-background-primary-default border border-border-button-default rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between">
              <h3 id="batch-paste-title" className="text-sm font-semibold text-text-primary">
                批量粘贴录入（支持 Excel / 飞书表格多行粘贴）
              </h3>
              <button
                type="button"
                onClick={() => setIsBatchPasteOpen(false)}
                aria-label="关闭批量导入"
                className="p-1 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-text-secondary mb-1">默认周期</label>
                  <select
                    value={pasteCadence}
                    onChange={(e) => {
                      const next = e.target.value as GoalCadence;
                      setPasteCadence(next);
                      setPastePeriodKey(getPeriodOptionsByCadence(next)[0].key);
                    }}
                    className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    <option value="weekly">周目标</option>
                    <option value="monthly">月目标</option>
                    <option value="probation">试用期</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-text-secondary mb-1">默认时间段</label>
                  <select
                    value={pastePeriodKey}
                    onChange={(e) => setPastePeriodKey(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    {getPeriodOptionsByCadence(pasteCadence).map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-text-secondary mb-1">默认主责人</label>
                  <select
                    value={pasteDefaultOwner}
                    onChange={(e) => setPasteDefaultOwner(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    <optgroup label="人类 FDE">
                      {members.map((m) => (
                        <option key={m.id} value={`member::${m.id}`}>
                          {m.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="AI Agent">
                      {aiAgents.map((a) => (
                        <option key={a.id} value={`agent::${a.id}`}>
                          {a.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-text-secondary mb-1">默认关联项目</label>
                  <select
                    value={pasteDefaultProject}
                    onChange={(e) => setPasteDefaultProject(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg"
                  >
                    <option value="">全局 / 无</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="batch-paste-textarea"
                  className="block font-medium text-text-secondary mb-1"
                >
                  粘贴多行文本（每行一条；支持用 Tab 或 | 分隔：目标内容 | 验收标准 | 负责人 | 截止日期）
                </label>
                <textarea
                  id="batch-paste-textarea"
                  rows={5}
                  value={pasteRawText}
                  onChange={(e) => setPasteRawText(e.target.value)}
                  placeholder={
                    '完成企微卡片回调压力测试 | 200 并发下零丢包 | 立夫 | 12-06\n对齐海外拓展部脱敏字段 | 涉敏字段 100% 校验 | 存中 | 12-08\n蜂二巡检补齐 2F 方案模板 | 存量达标 | 蜂二 | 12-06'
                  }
                  className="w-full p-3 font-mono-tabular text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600 resize-y"
                />
              </div>

              {parsedBatchPreview.length > 0 && (
                <div className="border border-border-button-default rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-background-secondary-default border-b border-border-button-default text-[11px] font-semibold text-text-secondary flex items-center justify-between">
                    <span>解析预览</span>
                    <span className="font-mono-tabular">{parsedBatchPreview.length} 行</span>
                  </div>
                  <div className="max-h-44 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border-button-default text-[11px] text-text-tertiary">
                          <th className="py-1.5 px-2.5">目标内容</th>
                          <th className="py-1.5 px-2.5">验收标准</th>
                          <th className="py-1.5 px-2.5">主责人</th>
                          <th className="py-1.5 px-2.5 text-center">截止</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-separator-border">
                        {parsedBatchPreview.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5 px-2.5 font-medium text-text-primary">
                              {row.title}
                            </td>
                            <td className="py-1.5 px-2.5 text-text-secondary">{row.targetLabel}</td>
                            <td className="py-1.5 px-2.5 text-text-secondary">
                              {resolveOwnerName(row.ownerType, row.ownerId)}
                            </td>
                            <td className="py-1.5 px-2.5 text-center font-mono-tabular text-text-secondary">
                              {row.dueDate}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-border-button-default flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsBatchPasteOpen(false)}
                className="px-4 py-2 text-xs font-medium text-text-secondary hover:bg-background-tertiary-default rounded-lg cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="confirm-batch-paste-btn"
                disabled={parsedBatchPreview.length === 0}
                onClick={handleConfirmBatchPaste}
                className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                批量导入 ({parsedBatchPreview.length} 条)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spreadsheet Right-Click Context Menu (Portaled to document.body to stay viewport-locked across scrolls) */}
      {contextMenu &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label="多维表右键操作菜单"
            data-testid="bitable-context-menu"
            style={(() => {
              const initPos = clampMenuPos(contextMenu.x, contextMenu.y, 320);
              return { left: initPos.x, top: initPos.y };
            })()}
            className="fixed z-[9999] w-60 max-h-[calc(100vh-24px)] overflow-y-auto bg-background-primary-default border border-border-button-default rounded-lg shadow-xl py-1.5 text-xs text-text-secondary select-none"
          >
          {contextMenu.kind === 'row' && (() => {
            const goal = goals.find((g) => g.id === contextMenu.goalId);
            if (!goal) return null;
            const isInMultiSelection =
              selectedGoalIds.length > 1 && selectedGoalIds.includes(goal.id);
            const targetIds = isInMultiSelection ? selectedGoalIds : [goal.id];
            const scopeHint = isInMultiSelection ? ` (${targetIds.length} 行)` : '';

            return (
              <>
                <div className="px-3 py-1.5 text-[11px] font-medium text-text-tertiary border-b border-separator-border truncate">
                  {isInMultiSelection
                    ? `批量操作 · 已选 ${targetIds.length} 行`
                    : goal.title}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const isAlreadyDone = !isInMultiSelection && goal.status === 'completed';
                    onBulkUpdateGoals(
                      targetIds,
                      isAlreadyDone
                        ? { status: 'in_progress' }
                        : { status: 'completed', progressPct: 100 },
                    );
                    onNotify(
                      isAlreadyDone
                        ? `已将「${goal.title}」重设为进行中`
                        : isInMultiSelection
                        ? `已快速完成 ${targetIds.length} 项目标`
                        : `已快速完成「${goal.title}」`,
                    );
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-state-success-base/30 text-state-success-text font-medium text-left cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-state-success-text shrink-0" />
                  <span>
                    {!isInMultiSelection && goal.status === 'completed'
                      ? '重设为进行中'
                      : `快速完成${scopeHint}`}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActiveKrGoalId(goal.id);
                    setContextMenu(null);
                    window.requestAnimationFrame(() => {
                      newKrInputRef.current?.focus();
                    });
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <ListChecks className="w-3.5 h-3.5 text-accent-600 shrink-0" />
                  <span>
                    添加子任务
                    {goal.keyResults.length > 0 ? ` (${goal.keyResults.length})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleGroupQuickInsert({
                      cadence: goal.cadence,
                      periodKey: goal.periodKey,
                      periodLabel: goal.periodLabel,
                      ownerType: goal.ownerType,
                      ownerId: goal.ownerId,
                      projectId: goal.projectId,
                    });
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                  <span>在同周期新增一行</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onDuplicateGoals(targetIds);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                  <span>复制{isInMultiSelection ? `已选行${scopeHint}` : '此行'}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onLocateInCockpit(
                      goal.projectId
                        ? { type: 'project', id: goal.projectId }
                        : { type: goal.ownerType, id: goal.ownerId },
                      'isometric',
                    );
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-accent-600 shrink-0" />
                  <span>在 2.5D 驾驶舱定位</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const text = `${goal.periodLabel}\t${goal.title}\t${goal.targetLabel}\t${resolveOwnerName(goal.ownerType, goal.ownerId)}`;
                    void navigator.clipboard?.writeText(text);
                    onNotify('已复制该行内容到剪贴板');
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                  <span>复制文本内容</span>
                </button>

                <div className="my-1 border-t border-separator-border" />

                <div className="px-3 py-1">
                  <div className="text-[11px] text-text-tertiary mb-1">状态快切{scopeHint}</div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      ['planned', 'in_progress', 'at_risk', 'completed'] as GoalStatus[]
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          onBulkUpdateGoals(targetIds, {
                            status: st,
                            ...(st === 'completed' ? { progressPct: 100 } : {}),
                          });
                          setContextMenu(null);
                        }}
                        className={`px-2 py-1 rounded text-[11px] text-left border transition-colors cursor-pointer ${
                          goal.status === st && !isInMultiSelection
                            ? 'bg-accent-600 text-text-white border-accent-600 font-medium'
                            : 'bg-background-secondary-default hover:bg-background-tertiary-default border-border-button-default ' +
                              GOAL_STATUS_META[st].textColor
                        }`}
                      >
                        {GOAL_STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="px-3 py-1">
                  <div className="text-[11px] text-text-tertiary mb-1">优先级{scopeHint}</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['高', '中', '常规'] as TaskPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          onBulkUpdateGoals(targetIds, { priority: p });
                          setContextMenu(null);
                        }}
                        className={`px-2 py-1 rounded text-[11px] text-center border transition-colors cursor-pointer ${
                          goal.priority === p && !isInMultiSelection
                            ? 'bg-accent-600 text-text-white border-accent-600 font-medium'
                            : 'bg-background-secondary-default hover:bg-background-tertiary-default border-border-button-default ' +
                              TASK_PRIORITY_TEXT_COLOR[p]
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="my-1 border-t border-separator-border" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onBulkDeleteGoals(targetIds);
                    if (isInMultiSelection) setRowSelection({});
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-text-error-primary hover:bg-background-tertiary-error/60 text-left cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>删除目标{scopeHint}</span>
                </button>
              </>
            );
          })()}

          {contextMenu.kind === 'group' && (
            <>
              <div className="px-3 py-1.5 text-[11px] font-medium text-text-tertiary border-b border-separator-border truncate">
                分组 · {contextMenu.title}
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleGroupRow(contextMenu.rowId);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
              >
                {contextMenu.isExpanded ? (
                  <ChevronRight className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                )}
                <span>{contextMenu.isExpanded ? '收起此分组' : '展开此分组'}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleGroupQuickInsert(contextMenu.presetPatch);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-accent-600 shrink-0" />
                <span>在此组新增一行</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setRowSelection((prev) => {
                    const next = { ...prev };
                    for (const id of contextMenu.leafGoalIds) next[id] = true;
                    return next;
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                <span>选中本组全部 ({contextMenu.leafGoalIds.length} 行)</span>
              </button>

              <div className="my-1 border-t border-separator-border" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExpanded(true);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                <span>展开全部分组</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExpanded({});
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                <span>收起全部分组</span>
              </button>
            </>
          )}

          {contextMenu.kind === 'header' && (
            <>
              <div className="px-3 py-1.5 text-[11px] font-medium text-text-tertiary border-b border-separator-border truncate">
                列 · {contextMenu.label}
              </div>

              {contextMenu.canSort && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSorting([{ id: contextMenu.columnId, desc: false }]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                    <span>按此列升序排列</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSorting([{ id: contextMenu.columnId, desc: true }]);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                    <span>按此列降序排列</span>
                  </button>

                  {contextMenu.sortedDir && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSorting((prev) =>
                          prev.filter((s) => s.id !== contextMenu.columnId),
                        );
                        setContextMenu(null);
                      }}
                      className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                      <span>取消此列排序</span>
                    </button>
                  )}
                </>
              )}

              {contextMenu.groupableMode && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    handleGroupModeChange(contextMenu.groupableMode!);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-accent-600 shrink-0" />
                  <span>按「{contextMenu.label}」分组</span>
                </button>
              )}

              {(contextMenu.canResize || contextMenu.canHide) && (
                <div className="my-1 border-t border-separator-border" />
              )}

              {contextMenu.canResize && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    table.getColumn(contextMenu.columnId)?.resetSize();
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                  <span>重置此列宽度</span>
                </button>
              )}

              {contextMenu.canHide && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    table.getColumn(contextMenu.columnId)?.toggleVisibility(false);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-background-tertiary-default text-left cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
                  <span>隐藏此列</span>
                </button>
              )}
            </>
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
