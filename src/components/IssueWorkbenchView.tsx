import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileCode2,
  GitBranch,
  GitCommit,
  GitMerge,
  GitPullRequest,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  AuthUser,
  FdeMember,
  IssueKind,
  IssueRepoSyncStatus,
  IssueStatus,
  OpenGlobalContextMenuFn,
  ProjectIssue,
  TaskPriority,
} from '../types/fde';

export interface NewIssuePayload {
  kind: IssueKind;
  title: string;
  description: string;
  targetModule: string;
  targetFilePath?: string;
  repoUrl?: string;
  targetBranch: string;
  featureBranch: string;
  proposedChange?: string;
  priority: TaskPriority;
  pushImmediately?: boolean;
}

interface IssueWorkbenchViewProps {
  issues: ProjectIssue[];
  currentUser: AuthUser;
  members: FdeMember[];
  defaultRepoUrl?: string;
  onAddIssue: (payload: NewIssuePayload) => ProjectIssue;
  onUpdateIssue: (issueId: string, patch: Partial<ProjectIssue>) => void;
  onDeleteIssue: (issueId: string) => void;
  onMockPushIssue: (
    issueId: string,
    targetStage: 'pushed_branch' | 'pr_opened' | 'merged',
  ) => void;
  onAddComment: (issueId: string, body: string) => void;
  onOpenContextMenu: OpenGlobalContextMenuFn;
  onNotify: (text: string) => void;
}

const DEFAULT_REPO_URL = 'https://github.com/huasheng718/FDE-ds.git';

const TARGET_MODULES = [
  '驾驶舱 · 2.5D 舞台',
  '需求 · 原始需求池',
  '目标 · OKR 画布',
  '目标 · 试用期 / 表格',
  '日报 · 年度热力图',
  '项目 · 矿脉矩阵',
  '知识 · 文件夹目录',
  '成员 · 一人一档',
  '帮助 · MCP 手册',
  '全局架构与性能',
];

const REPO_FILE_SUGGESTIONS = [
  'src/App.tsx',
  'src/components/IsometricCockpitStage.tsx',
  'src/components/RequirementsWorkbenchView.tsx',
  'src/components/OkrCanvasView.tsx',
  'src/components/GoalsWorkbenchView.tsx',
  'src/components/GoalsManagementView.tsx',
  'src/components/DailyReportsView.tsx',
  'src/components/KnowledgeBaseView.tsx',
  'src/components/MembersWorkbenchView.tsx',
  'src/components/HelpManualView.tsx',
  'src/data/initialFdeState.ts',
  'src/types/fde.ts',
];

const ISSUE_STATUS_META: Record<IssueStatus, { label: string; color: string }> = {
  open: { label: '待处理', color: 'text-amber-700' },
  reviewing: { label: '评审中', color: 'text-blue-600' },
  pr_submitted: { label: '已提交 PR', color: 'text-indigo-700' },
  merged: { label: '已合入', color: 'text-emerald-700' },
  closed: { label: '已关闭', color: 'text-slate-500' },
};

const REPO_SYNC_META: Record<IssueRepoSyncStatus, { label: string; color: string }> = {
  local_draft: { label: '本地草稿', color: 'text-slate-500' },
  pushed_branch: { label: '已推分支', color: 'text-blue-600' },
  pr_opened: { label: 'PR 待审', color: 'text-indigo-700' },
  merged: { label: '已合入 main', color: 'text-emerald-700' },
};

const PRIORITY_COLOR: Record<TaskPriority, string> = {
  高: 'text-red-600',
  中: 'text-amber-600',
  常规: 'text-slate-500',
};

const KIND_LABEL: Record<IssueKind, string> = {
  optimization: '优化建议',
  repo_change: '代码仓修改',
};

const PRESET_ISSUES: Array<{ label: string; payload: NewIssuePayload }> = [
  {
    label: '示例：界面体验优化',
    payload: {
      kind: 'optimization',
      title: '支持快捷键 Cmd/Ctrl + K 全局检索需求、目标与知识文档',
      description:
        '在多个工作台视图之间切换时，希望增加统一命令面板，直接按关键字跳转到对应 OKR 节点、知识条目或项目。',
      targetModule: '全局架构与性能',
      targetFilePath: 'src/App.tsx',
      targetBranch: 'main',
      featureBranch: 'opt/global-command-palette',
      proposedChange:
        '1. 在 App.tsx 监听 Meta+K / Ctrl+K\n2. 聚合 requirements、workGoals、knowledgeLayers 索引\n3. 回车跳转并定位实体',
      priority: '高',
    },
  },
  {
    label: '示例：代码仓 PR 修改',
    payload: {
      kind: 'repo_change',
      title: 'OkrCanvasView 连接线在节点折叠或高亮时增加平滑过渡',
      description:
        '当切换个人链路筛选时，SVG 贝塞尔曲线出现瞬时跳变，建议为连接线 path 增加 stroke-opacity 与路径计算防抖。',
      targetModule: '目标 · OKR 画布',
      targetFilePath: 'src/components/OkrCanvasView.tsx',
      targetBranch: 'main',
      featureBranch: 'fix/okr-edge-transition',
      proposedChange:
        '--- a/src/components/OkrCanvasView.tsx\n+++ b/src/components/OkrCanvasView.tsx\n@@ -740,4 +740,5 @@\n- className="stroke-slate-300"\n+ className="stroke-slate-300 transition-opacity duration-150"',
      priority: '中',
    },
  },
];

function slugifyBranch(kind: IssueKind, title: string): string {
  const prefix = kind === 'repo_change' ? 'feat' : 'opt';
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return `${prefix}/${ascii || `issue-${Date.now().toString().slice(-4)}`}`;
}

export function IssueWorkbenchView({
  issues,
  currentUser,
  defaultRepoUrl,
  onAddIssue,
  onUpdateIssue,
  onDeleteIssue,
  onMockPushIssue,
  onAddComment,
  onOpenContextMenu,
  onNotify,
}: IssueWorkbenchViewProps) {
  const effectiveDefaultRepoUrl = defaultRepoUrl?.trim() || DEFAULT_REPO_URL;
  const [kindFilter, setKindFilter] = useState<'ALL' | IssueKind>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | IssueStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIssueId, setSelectedIssueId] = useState<string>(issues[0]?.id ?? '');

  const [createOpen, setCreateOpen] = useState(false);
  const [draftKind, setDraftKind] = useState<IssueKind>('repo_change');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftModule, setDraftModule] = useState(TARGET_MODULES[0]);
  const [draftFilePath, setDraftFilePath] = useState('src/App.tsx');
  const [draftRepoUrl, setDraftRepoUrl] = useState(effectiveDefaultRepoUrl);
  const [draftTargetBranch, setDraftTargetBranch] = useState('main');
  const [draftFeatureBranch, setDraftFeatureBranch] = useState('feat/workbench-improvement');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>('中');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftProposedChange, setDraftProposedChange] = useState('');

  const [editingRepoId, setEditingRepoId] = useState<string | null>(null);
  const [repoDraftText, setRepoDraftText] = useState('');
  const [editingPatchId, setEditingPatchId] = useState<string | null>(null);
  const [patchDraftText, setPatchDraftText] = useState('');
  const [commentText, setCommentText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((item) => {
      if (kindFilter !== 'ALL' && item.kind !== kindFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.targetModule.toLowerCase().includes(q) ||
        (item.targetFilePath ?? '').toLowerCase().includes(q) ||
        item.featureBranch.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q)
      );
    });
  }, [issues, kindFilter, statusFilter, searchQuery]);

  const activeIssue = useMemo(() => {
    return (
      filteredIssues.find((i) => i.id === selectedIssueId) ??
      filteredIssues[0] ??
      issues.find((i) => i.id === selectedIssueId) ??
      issues[0] ??
      null
    );
  }, [filteredIssues, issues, selectedIssueId]);

  const stats = useMemo(() => {
    const openOrReview = issues.filter(
      (i) => i.status === 'open' || i.status === 'reviewing',
    ).length;
    const prOpened = issues.filter(
      (i) => i.repoSyncStatus === 'pushed_branch' || i.repoSyncStatus === 'pr_opened',
    ).length;
    const merged = issues.filter((i) => i.status === 'merged').length;
    const optimizationCount = issues.filter((i) => i.kind === 'optimization').length;
    const repoChangeCount = issues.filter((i) => i.kind === 'repo_change').length;
    return {
      total: issues.length,
      openOrReview,
      prOpened,
      merged,
      optimizationCount,
      repoChangeCount,
    };
  }, [issues]);

  const resetDraftForm = (kind: IssueKind = 'repo_change') => {
    setDraftKind(kind);
    setDraftTitle('');
    setDraftModule(TARGET_MODULES[0]);
    setDraftFilePath('src/App.tsx');
    setDraftRepoUrl(effectiveDefaultRepoUrl);
    setDraftTargetBranch('main');
    setDraftFeatureBranch(
      kind === 'repo_change' ? 'feat/workbench-update' : 'opt/experience-polish',
    );
    setDraftPriority('中');
    setDraftDescription('');
    setDraftProposedChange('');
  };

  const handleOpenCreateModal = (kind: IssueKind = 'repo_change') => {
    resetDraftForm(kind);
    setCreateOpen(true);
  };

  const handleSubmitCreate = (pushImmediately: boolean) => {
    if (!draftTitle.trim()) return;
    const created = onAddIssue({
      kind: draftKind,
      title: draftTitle.trim(),
      description: draftDescription.trim() || draftTitle.trim(),
      targetModule: draftModule,
      targetFilePath: draftFilePath.trim() || undefined,
      repoUrl: draftRepoUrl.trim() || effectiveDefaultRepoUrl,
      targetBranch: draftTargetBranch.trim() || 'main',
      featureBranch:
        draftFeatureBranch.trim() || slugifyBranch(draftKind, draftTitle.trim()),
      proposedChange: draftProposedChange.trim() || undefined,
      priority: draftPriority,
      pushImmediately,
    });
    setSelectedIssueId(created.id);
    setCreateOpen(false);
  };

  const handleCopyMarkdown = (issue: ProjectIssue) => {
    const md = [
      `## [${issue.code}] ${issue.title}`,
      `- 类型：${KIND_LABEL[issue.kind]}`,
      `- 状态：${ISSUE_STATUS_META[issue.status].label}（${REPO_SYNC_META[issue.repoSyncStatus].label}）`,
      `- 所属模块：${issue.targetModule}`,
      issue.targetFilePath ? `- 关联文件：\`${issue.targetFilePath}\`` : null,
      `- 代码仓：\`${issue.repoUrl}\``,
      `- 分支链路：\`${issue.featureBranch}\` -> \`${issue.targetBranch}\``,
      issue.mockPrNumber ? `- PR：#${issue.mockPrNumber}` : null,
      issue.mockCommitSha ? `- Commit：\`${issue.mockCommitSha}\`` : null,
      '',
      '### 问题与优化描述',
      issue.description,
      issue.proposedChange ? `\n### 代码仓修改意见 / Patch\n\`\`\`diff\n${issue.proposedChange}\n\`\`\`` : null,
    ]
      .filter(Boolean)
      .join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(md);
    }
    setCopiedId(issue.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === issue.id ? null : prev)), 1800);
    onNotify(`已复制 ${issue.code} 的 Markdown / PR 修改意见`);
  };

  const buildIssueContextMenu = (e: React.MouseEvent, issue: ProjectIssue) => {
    onOpenContextMenu(e, {
      title: issue.title,
      subtitle: `${issue.code} · ${KIND_LABEL[issue.kind]} · ${REPO_SYNC_META[issue.repoSyncStatus].label}`,
      quickGroups: [
        {
          label: 'Issue 状态',
          columns: 4,
          options: (['open', 'reviewing', 'pr_submitted', 'merged'] as IssueStatus[]).map(
            (st) => ({
              id: `status-${st}`,
              label: ISSUE_STATUS_META[st].label,
              active: issue.status === st,
              tone: st === 'pr_submitted' ? 'blue' : 'default',
              onSelect: () => {
                onUpdateIssue(issue.id, {
                  status: st,
                  updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                });
              },
            }),
          ),
        },
      ],
      actions: [
        {
          id: 'select-issue',
          label: '在右侧面板查看详情与 Diff',
          tone: 'primary',
          onSelect: () => setSelectedIssueId(issue.id),
        },
        ...(issue.repoSyncStatus === 'local_draft'
          ? [
              {
                id: 'push-branch',
                label: '推送分支到代码仓',
                onSelect: () => onMockPushIssue(issue.id, 'pushed_branch'),
              },
            ]
          : []),
        ...(issue.repoSyncStatus !== 'pr_opened' && issue.repoSyncStatus !== 'merged'
          ? [
              {
                id: 'open-pr',
                label: '提交 PR 至 main',
                onSelect: () => onMockPushIssue(issue.id, 'pr_opened'),
              },
            ]
          : []),
        ...(issue.repoSyncStatus !== 'merged'
          ? [
              {
                id: 'merge-pr',
                label: '评审通过并合入 main',
                onSelect: () => onMockPushIssue(issue.id, 'merged'),
              },
            ]
          : []),
        {
          id: 'copy-issue-md',
          label: '复制 Markdown / Patch 意见',
          dividerBefore: true,
          onSelect: () => handleCopyMarkdown(issue),
        },
        {
          id: 'delete-issue',
          label: '删除此 Issue',
          tone: 'danger',
          dividerBefore: true,
          onSelect: () => onDeleteIssue(issue.id),
        },
      ],
    });
  };

  return (
    <div
      className="space-y-4"
      data-testid="issue-workbench-view"
      data-view="issue"
    >
      {/* Top 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Issue 总数</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900">
              {stats.total}
            </span>
            <span className="text-xs font-mono-tabular text-slate-500">
              优化 {stats.optimizationCount} · 代码 {stats.repoChangeCount}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">待处理 / 评审中</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-amber-700">
              {stats.openOrReview}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">PR / 分支</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-blue-600">
              {stats.prOpened}
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">已合入 main</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-emerald-700">
              {stats.merged}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Primary Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="检索编号、模块、文件路径或分支..."
              className="w-60 sm:w-72 pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div
            role="tablist"
            aria-label="Issue 类型筛选"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'ALL', label: '全部类型' },
                { id: 'optimization', label: '优化建议' },
                { id: 'repo_change', label: '代码仓修改' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={kindFilter === tab.id}
                onClick={() => setKindFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  kindFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="按 Issue 状态筛选"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | IssueStatus)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
          >
            <option value="ALL">全部状态</option>
            <option value="open">待处理</option>
            <option value="reviewing">评审中</option>
            <option value="pr_submitted">已提交 PR</option>
            <option value="merged">已合入</option>
            <option value="closed">已关闭</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="new-optimization-issue-btn"
            onClick={() => handleOpenCreateModal('optimization')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>提优化建议</span>
          </button>
          <button
            type="button"
            data-testid="new-repo-issue-btn"
            onClick={() => handleOpenCreateModal('repo_change')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitPullRequest className="w-3.5 h-3.5" />
            <span>提交代码仓修改</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left List */}
        <div className="lg:col-span-7 space-y-2.5">
          {filteredIssues.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <div className="text-xs font-medium text-slate-500">
                当前筛选条件下暂无 Issue 记录
              </div>
              <button
                type="button"
                onClick={() => handleOpenCreateModal('repo_change')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>提交第一条 Issue</span>
              </button>
            </div>
          ) : (
            filteredIssues.map((issue) => {
              const isSelected = activeIssue?.id === issue.id;
              const statusMeta = ISSUE_STATUS_META[issue.status];
              const syncMeta = REPO_SYNC_META[issue.repoSyncStatus];
              return (
                <div
                  key={issue.id}
                  data-issue-id={issue.id}
                  onClick={() => setSelectedIssueId(issue.id)}
                  onContextMenu={(e) => buildIssueContextMenu(e, issue)}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/40 border-blue-500'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-500 font-mono-tabular">
                      <span className="font-semibold text-slate-800">{issue.code}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          issue.kind === 'repo_change'
                            ? 'text-blue-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {KIND_LABEL[issue.kind]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={PRIORITY_COLOR[issue.priority]}>
                        {issue.priority}优先
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{issue.targetModule}</span>
                    </div>

                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span className={`font-medium ${syncMeta.color}`}>
                        {syncMeta.label}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className={`font-semibold ${statusMeta.color}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900 leading-snug">
                    {issue.title}
                  </h3>

                  <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {issue.description}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 font-mono-tabular">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {issue.targetFilePath && (
                        <span className="inline-flex items-center gap-1 text-slate-700 truncate max-w-[220px]">
                          <FileCode2 className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{issue.targetFilePath}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-slate-500 truncate max-w-[190px]">
                        <GitBranch className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{issue.featureBranch}</span>
                      </span>
                      {issue.mockPrNumber && (
                        <span className="text-indigo-700 font-semibold">
                          PR #{issue.mockPrNumber}
                        </span>
                      )}
                      {issue.mockCommitSha && (
                        <span className="text-slate-500">
                          @{issue.mockCommitSha}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span>
                        {issue.authorName} · {issue.updatedAt}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <MessageSquare className="w-3 h-3" />
                        <span>{issue.comments.length}</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail & Mock Git Repo Console */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4 lg:sticky lg:top-4">
          {!activeIssue ? (
            <div className="py-12 text-center text-xs text-slate-500">
              选择左侧任意 Issue 查看详情与代码仓同步状态
            </div>
          ) : (
            <>
              <div className="pb-3 border-b border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span className="font-semibold text-slate-800">
                    {activeIssue.code} · {KIND_LABEL[activeIssue.kind]}
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="更改 Issue 状态"
                      value={activeIssue.status}
                      onChange={(e) =>
                        onUpdateIssue(activeIssue.id, {
                          status: e.target.value as IssueStatus,
                          updatedAt: new Date()
                            .toISOString()
                            .slice(0, 16)
                            .replace('T', ' '),
                        })
                      }
                      className="px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded-md text-slate-800 cursor-pointer"
                    >
                      <option value="open">待处理</option>
                      <option value="reviewing">评审中</option>
                      <option value="pr_submitted">已提交 PR</option>
                      <option value="merged">已合入</option>
                      <option value="closed">已关闭</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleCopyMarkdown(activeIssue)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
                    >
                      {copiedId === activeIssue.id ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === activeIssue.id ? '已复制' : '复制'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`删除 ${activeIssue.code}`}
                      onClick={() => onDeleteIssue(activeIssue.id)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h2 className="text-sm font-bold text-slate-900 leading-snug">
                  {activeIssue.title}
                </h2>
                <div className="text-[11px] text-slate-500 font-mono-tabular">
                  {activeIssue.authorName} 提交 · {activeIssue.targetModule} · 更新于{' '}
                  {activeIssue.updatedAt}
                </div>
              </div>

              <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                {activeIssue.description}
              </div>

              {/* Mock Repository Sync Console */}
              <div
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs"
                data-testid="mock-repo-console"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>代码仓同步</span>
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] font-semibold ${
                      REPO_SYNC_META[activeIssue.repoSyncStatus].color
                    }`}
                  >
                    {REPO_SYNC_META[activeIssue.repoSyncStatus].label}
                  </span>
                </div>

                <div className="space-y-1 text-[11px] font-mono-tabular text-slate-600">
                  {editingRepoId === activeIssue.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={repoDraftText}
                        onChange={(e) => setRepoDraftText(e.target.value)}
                        placeholder={effectiveDefaultRepoUrl}
                        className="flex-1 px-2 py-1 text-[11px] font-mono bg-white border border-blue-400 rounded focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextUrl = repoDraftText.trim() || effectiveDefaultRepoUrl;
                          onUpdateIssue(activeIssue.id, { repoUrl: nextUrl });
                          setEditingRepoId(null);
                          onNotify('已更新 Issue 代码仓地址');
                        }}
                        className="px-2 py-1 text-[11px] font-sans font-medium text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer"
                      >
                        保存
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRepoId(null)}
                        className="px-2 py-1 text-[11px] font-sans text-slate-600 bg-white border border-slate-300 rounded cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate">
                        仓库：<span className="text-slate-800">{activeIssue.repoUrl}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRepoId(activeIssue.id);
                          setRepoDraftText(activeIssue.repoUrl);
                        }}
                        className="shrink-0 font-sans text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                      >
                        修改
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      分支：<span className="text-slate-900">{activeIssue.featureBranch}</span> →{' '}
                      <span className="text-slate-900">{activeIssue.targetBranch}</span>
                    </span>
                    {activeIssue.mockCommitSha && (
                      <span className="inline-flex items-center gap-0.5 text-slate-700">
                        <GitCommit className="w-3 h-3" />
                        <span>{activeIssue.mockCommitSha}</span>
                      </span>
                    )}
                    {activeIssue.mockPrNumber && (
                      <span className="text-indigo-700 font-semibold">
                        PR #{activeIssue.mockPrNumber}
                      </span>
                    )}
                  </div>
                  {activeIssue.targetFilePath && (
                    <div className="truncate">
                      目标文件：<span className="text-blue-700">{activeIssue.targetFilePath}</span>
                    </div>
                  )}
                </div>

                {/* Sync Pipeline Steps */}
                <div className="grid grid-cols-4 gap-1 pt-1 text-[10px] font-mono-tabular">
                  {(
                    [
                      { key: 'local_draft', label: '1. 草稿' },
                      { key: 'pushed_branch', label: '2. 推分支' },
                      { key: 'pr_opened', label: '3. 提交 PR' },
                      { key: 'merged', label: '4. 已合入' },
                    ] as const
                  ).map((step, idx) => {
                    const order = ['local_draft', 'pushed_branch', 'pr_opened', 'merged'];
                    const reached = order.indexOf(activeIssue.repoSyncStatus) >= idx;
                    return (
                      <div
                        key={step.key}
                        className={`px-1.5 py-1 rounded text-center border ${
                          reached
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-400 border-slate-200'
                        }`}
                      >
                        {step.label}
                      </div>
                    );
                  })}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activeIssue.repoSyncStatus === 'local_draft' && (
                    <button
                      type="button"
                      data-testid="mock-push-branch-btn"
                      onClick={() => onMockPushIssue(activeIssue.id, 'pushed_branch')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-md cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-blue-600" />
                      <span>推送分支</span>
                    </button>
                  )}

                  {activeIssue.repoSyncStatus !== 'pr_opened' &&
                    activeIssue.repoSyncStatus !== 'merged' && (
                      <button
                        type="button"
                        data-testid="mock-open-pr-btn"
                        onClick={() => onMockPushIssue(activeIssue.id, 'pr_opened')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md cursor-pointer"
                      >
                        <GitPullRequest className="w-3.5 h-3.5" />
                        <span>提交 PR 至代码仓</span>
                      </button>
                    )}

                  {activeIssue.repoSyncStatus !== 'merged' && (
                    <button
                      type="button"
                      data-testid="mock-merge-pr-btn"
                      onClick={() => onMockPushIssue(activeIssue.id, 'merged')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-md cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      <span>合入 main</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Proposed Change / Diff Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    修改意见 / Patch 预览
                  </span>
                  {editingPatchId === activeIssue.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPatchId(null)}
                        className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateIssue(activeIssue.id, {
                            proposedChange: patchDraftText,
                            updatedAt: new Date()
                              .toISOString()
                              .slice(0, 16)
                              .replace('T', ' '),
                          });
                          setEditingPatchId(null);
                          onNotify('已更新代码仓修改意见');
                        }}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        保存修改
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPatchId(activeIssue.id);
                        setPatchDraftText(activeIssue.proposedChange ?? '');
                      }}
                      className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                    >
                      编辑 Patch / 意见
                    </button>
                  )}
                </div>

                {editingPatchId === activeIssue.id ? (
                  <textarea
                    rows={6}
                    value={patchDraftText}
                    onChange={(e) => setPatchDraftText(e.target.value)}
                    placeholder="填写拟修改的文件位置、diff 片段或代码实施建议..."
                    className="w-full p-2.5 text-[11px] font-mono bg-white border border-blue-400 rounded-lg focus:outline-none"
                  />
                ) : (
                  <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed whitespace-pre-wrap">
                    {activeIssue.proposedChange || '// 暂未填写 Patch 片段，点击右上角「编辑 Patch / 意见」补充'}
                  </pre>
                )}
              </div>

              {/* Comments / Review Thread */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  评审记录 ({activeIssue.comments.length})
                </div>

                {activeIssue.comments.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {activeIssue.comments.map((cm) => (
                      <div
                        key={cm.id}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
                          <span className="font-semibold text-slate-800">{cm.authorName}</span>
                          <span>{cm.createdAt}</span>
                        </div>
                        <div className="mt-1 text-slate-700 leading-relaxed">{cm.body}</div>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!commentText.trim()) return;
                    onAddComment(activeIssue.id, commentText.trim());
                    setCommentText('');
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={`以「${currentUser.name}」补充意见或评审反馈...`}
                    className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-lg cursor-pointer shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>回复</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create Issue Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div
            className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden text-xs"
            data-testid="create-issue-modal"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900">
                提交项目优化建议 / 代码仓修改意见
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="关闭弹窗"
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
              {/* Kind Switcher + Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'optimization', label: '优化建议' },
                      { id: 'repo_change', label: '代码仓修改' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDraftKind(opt.id);
                        setDraftFeatureBranch(
                          slugifyBranch(opt.id, draftTitle || 'workbench-update'),
                        );
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        draftKind === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_ISSUES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setDraftKind(preset.payload.kind);
                        setDraftTitle(preset.payload.title);
                        setDraftModule(preset.payload.targetModule);
                        setDraftFilePath(preset.payload.targetFilePath ?? '');
                        setDraftTargetBranch(preset.payload.targetBranch);
                        setDraftFeatureBranch(preset.payload.featureBranch);
                        setDraftPriority(preset.payload.priority);
                        setDraftDescription(preset.payload.description);
                        setDraftProposedChange(preset.payload.proposedChange ?? '');
                      }}
                      className="px-2 py-1 text-[11px] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-slate-600 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Issue 标题 *</span>
                  <input
                    type="text"
                    data-testid="issue-title-input"
                    value={draftTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftTitle(val);
                    }}
                    placeholder="简明描述优化点或代码仓修改目标..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">所属模块</span>
                    <select
                      value={draftModule}
                      onChange={(e) => setDraftModule(e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      {TARGET_MODULES.map((mod) => (
                        <option key={mod} value={mod}>
                          {mod}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">目标文件</span>
                    <input
                      type="text"
                      list="issue-repo-files"
                      value={draftFilePath}
                      onChange={(e) => setDraftFilePath(e.target.value)}
                      placeholder="src/components/..."
                      className="w-full px-2.5 py-2 font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                    <datalist id="issue-repo-files">
                      {REPO_FILE_SUGGESTIONS.map((fp) => (
                        <option key={fp} value={fp} />
                      ))}
                    </datalist>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">优先级</span>
                    <select
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value as TaskPriority)}
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      <option value="高">高</option>
                      <option value="中">中</option>
                      <option value="常规">常规</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">修改分支</span>
                    <input
                      type="text"
                      value={draftFeatureBranch}
                      onChange={(e) => setDraftFeatureBranch(e.target.value)}
                      className="w-full px-2.5 py-2 font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">合入目标分支</span>
                    <select
                      value={draftTargetBranch}
                      onChange={(e) => setDraftTargetBranch(e.target.value)}
                      className="w-full px-2.5 py-2 font-mono bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      <option value="main">main</option>
                      <option value="develop">develop</option>
                      <option value="release/v1.2">release/v1.2</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">代码仓地址</span>
                  <input
                    type="text"
                    value={draftRepoUrl}
                    onChange={(e) => setDraftRepoUrl(e.target.value)}
                    placeholder={effectiveDefaultRepoUrl}
                    className="w-full px-2.5 py-2 font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">详细优化背景与问题描述</span>
                  <textarea
                    rows={3}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    placeholder="说明当前痛点、预期效果或交互改进方案..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    代码仓修改意见 / Diff 草案
                  </span>
                  <textarea
                    rows={4}
                    data-testid="issue-patch-input"
                    value={draftProposedChange}
                    onChange={(e) => setDraftProposedChange(e.target.value)}
                    placeholder={`仓库地址：${effectiveDefaultRepoUrl}\n可贴入拟修改的 diff、组件 props 调整或实现思路...`}
                    className="w-full px-3 py-2 font-mono text-[11px] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </label>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                data-testid="save-issue-draft-btn"
                disabled={!draftTitle.trim()}
                onClick={() => handleSubmitCreate(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer disabled:opacity-45"
              >
                保存为草稿 Issue
              </button>
              <button
                type="button"
                data-testid="submit-issue-push-repo-btn"
                disabled={!draftTitle.trim()}
                onClick={() => handleSubmitCreate(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-blue-600 rounded-lg cursor-pointer disabled:opacity-45"
              >
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>提交并推送</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
