import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  FileText,
  FolderGit2,
  Inbox,
  Play,
  Search,
  ShieldCheck,
  Target,
  Terminal,
  Users,
} from 'lucide-react';
import {
  AiAgentWorker,
  AuthUser,
  DailyReportEntry,
  FdeProject,
  KnowledgeTowerLayer,
  RawRequirement,
  WorkGoal,
  WorkbenchView,
} from '../types/fde';
import { MemberMetrics } from '../utils/fdeMetrics';

interface HelpManualViewProps {
  currentUser: AuthUser;
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  aiAgents: AiAgentWorker[];
  requirements: RawRequirement[];
  workGoals: WorkGoal[];
  dailyReports: DailyReportEntry[];
  knowledgeLayers: KnowledgeTowerLayer[];
  apiBaseUrl?: string;
  onNavigateView: (view: WorkbenchView) => void;
  onNotify: (text: string) => void;
}

type HelpTab = 'mcp' | 'handbook' | 'rbac_faq';
type McpClientType = 'cursor' | 'claude' | 'windsurf' | 'sse';

interface McpParamDef {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

interface McpToolDef {
  id: string;
  name: string;
  access: 'read' | 'write';
  category: string;
  summary: string;
  allowedRoles: Array<AuthUser['role']>;
  samplePrompt: string;
  sampleArgs: Record<string, unknown>;
  params: McpParamDef[];
}

const CLIENT_META: Record<
  McpClientType,
  { label: string; configPath: string; transport: string; command: string }
> = {
  cursor: {
    label: 'Cursor',
    configPath: '.cursor/mcp.json',
    transport: 'stdio',
    command: 'npx -y @fde-ops/mcp-server@latest',
  },
  claude: {
    label: 'Claude Desktop',
    configPath: '~/Library/Application Support/Claude/claude_desktop_config.json',
    transport: 'stdio',
    command: 'npx -y @fde-ops/mcp-server@latest',
  },
  windsurf: {
    label: 'Windsurf / Cline',
    configPath: 'mcp_config.json',
    transport: 'stdio + autoApprove',
    command: 'npx -y @fde-ops/mcp-server@latest',
  },
  sse: {
    label: 'HTTP / SSE',
    configPath: 'streamable-http',
    transport: 'SSE + Bearer',
    command: '/api/mcp/sse',
  },
};

const MCP_TOOLS: McpToolDef[] = [
  {
    id: 'cockpit-snapshot',
    name: 'fde_get_cockpit_snapshot',
    access: 'read',
    category: '驾驶舱',
    summary: '读取当前项目健康度、超载成员、待办/风险数及 AI 员工状态。',
    allowedRoles: ['admin', 'lead', 'member', 'bp_viewer'],
    samplePrompt: '调用 fde_get_cockpit_snapshot 列出高危阻塞项目与超载成员。',
    sampleArgs: {
      includeAgents: true,
      onlyBottlenecks: true,
    },
    params: [
      { name: 'includeAgents', type: 'boolean', required: false, description: '返回蜂一至蜂四运行状态' },
      { name: 'onlyBottlenecks', type: 'boolean', required: false, description: '仅返回预警或超载对象' },
    ],
  },
  {
    id: 'register-requirement',
    name: 'fde_register_requirement',
    access: 'write',
    category: '需求',
    summary: '写入原始需求并生成标准编号 REQ-YYYY-NN。',
    allowedRoles: ['admin', 'lead', 'member'],
    samplePrompt: '调用 fde_register_requirement 登记需求「物流部异常运单自动打标」，提出人王敏，优先级高。',
    sampleArgs: {
      title: '物流部异常运单自动打标与归因看板',
      requesterName: '王敏',
      requesterDept: '物流履约部',
      sourceChannel: '企微群聊',
      priority: '高',
      projectId: 'proj-ai-delivery',
    },
    params: [
      { name: 'title', type: 'string', required: true, description: '需求标题' },
      { name: 'rawDescription', type: 'string', required: false, description: '业务原话或背景摘录' },
      { name: 'requesterName', type: 'string', required: true, description: '提出人' },
      { name: 'requesterDept', type: 'string', required: true, description: '提出部门' },
      { name: 'sourceChannel', type: 'enum', required: true, description: '业务 BP 访谈 / 企微群聊 / 项目现场 / 管理层交办 / 线上反馈' },
      { name: 'priority', type: 'enum', required: false, description: '高 / 中 / 常规' },
    ],
  },
  {
    id: 'plan-goal',
    name: 'fde_plan_goal',
    access: 'write',
    category: '目标',
    summary: '将需求或任务规划至周目标 / 月目标 / 试用期并生成子任务 KR。',
    allowedRoles: ['admin', 'lead', 'member'],
    samplePrompt: '调用 fde_plan_goal 将 REQ-2026-01 规划为 2026 W49 周目标，负责人立夫。',
    sampleArgs: {
      sourceRequirementCode: 'REQ-2026-01',
      cadence: 'weekly',
      periodLabel: '2026 W49',
      title: '完成异常运单规则引擎联调上线',
      ownerId: 'fde-lifu',
      keyResults: ['完成 3 类异常标签规则校验', '端到端联调回归通过率 100%'],
    },
    params: [
      { name: 'sourceRequirementCode', type: 'string', required: false, description: '关联需求编号（建立双向追溯）' },
      { name: 'cadence', type: 'enum', required: true, description: 'weekly / monthly / probation' },
      { name: 'title', type: 'string', required: true, description: '目标名称' },
      { name: 'ownerId', type: 'string', required: true, description: '负责人或 AI 员工 ID' },
      { name: 'keyResults', type: 'string[]', required: false, description: '子任务列表' },
    ],
  },
  {
    id: 'submit-daily-report',
    name: 'fde_submit_daily_report',
    access: 'write',
    category: '日报',
    summary: '提交成员或 AI 员工日报，自动提取风险、待办与知识文档入塔。',
    allowedRoles: ['admin', 'lead', 'member'],
    samplePrompt: '调用 fde_submit_daily_report 提交日报：完成峰哥召回调优，推进 +4%，沉淀 SOP《RAG 分块召回调优清单》。',
    sampleArgs: {
      authorType: 'member',
      memberId: 'fde-mingan',
      projectId: 'proj-ai-fengge',
      monthlyGoalDelta: 4,
      knowledgeTitle: 'RAG 分块召回调优清单',
      knowledgeType: '排障 SOP',
    },
    params: [
      { name: 'authorType', type: 'enum', required: false, description: 'member / agent' },
      { name: 'memberId', type: 'string', required: true, description: '填报人 ID' },
      { name: 'projectId', type: 'string', required: true, description: '关联项目 ID' },
      { name: 'summary', type: 'string', required: true, description: '进展摘要' },
      { name: 'monthlyGoalDelta', type: 'number', required: false, description: '本月目标推进增量（0-20）' },
      { name: 'knowledgeTitle', type: 'string', required: false, description: '同步入库知识标题' },
    ],
  },
  {
    id: 'search-knowledge',
    name: 'fde_search_knowledge_tower',
    access: 'read',
    category: '知识',
    summary: '按 6 大目录或 1F-10F 楼层检索 SOP、Agent&Skill、代码仓与案例。',
    allowedRoles: ['admin', 'lead', 'member', 'bp_viewer'],
    samplePrompt: '调用 fde_search_knowledge_tower 在 Agent&skill 目录检索「企微」相关资产。',
    sampleArgs: {
      category: 'Agent&skill',
      keyword: '企微',
      limit: 5,
    },
    params: [
      { name: 'category', type: 'enum', required: false, description: '业务 / 方法论 / Agent&skill / 工程资产 / 案例库 / 学习库' },
      { name: 'floorNumber', type: 'number', required: false, description: '楼层 1-10' },
      { name: 'keyword', type: 'string', required: false, description: '检索关键词' },
    ],
  },
  {
    id: 'recommend-dispatch',
    name: 'fde_recommend_dispatch',
    access: 'write',
    category: '调度',
    summary: '测算成员余量并生成/执行跨区增援调派（仅组长及管理员）。',
    allowedRoles: ['admin', 'lead'],
    samplePrompt: '调用 fde_recommend_dispatch 测算超载成员与空闲机动余量并生成调派方案。',
    sampleArgs: {
      targetProjectId: 'proj-bp-rnd',
      dryRun: true,
    },
    params: [
      { name: 'targetProjectId', type: 'string', required: false, description: '目标阻塞项目 ID' },
      { name: 'dryRun', type: 'boolean', required: false, description: 'true 仅返回方案 / false 直接执行' },
    ],
  },
];

const MCP_RESOURCES = [
  { uri: 'fde://cockpit/summary', name: '驾驶舱实时态势快照' },
  { uri: 'fde://requirements/active', name: '待规划原始需求池' },
  { uri: 'fde://goals/{cadence}', name: '周 / 月 / 试用期目标清单' },
  { uri: 'fde://knowledge/directory', name: '6 大分类与 1F-10F 知识目录' },
  { uri: 'fde://members/{memberId}/dossier', name: '成员一人一档成长档案' },
];

const MCP_PROMPTS = [
  {
    id: 'morning-standup',
    title: '晨会阻塞巡检',
    promptText:
      '依次调用 fde_get_cockpit_snapshot 与 fde_recommend_dispatch(dryRun=true)，汇总高危阻塞、超载成员及跨区增援方案。',
  },
  {
    id: 'wecom-to-req',
    title: '原声转需求并排期',
    promptText:
      '调用 fde_register_requirement 写入以下原声，再调用 fde_plan_goal 规划为本周周目标并拆解 2-3 条 KR。',
  },
  {
    id: 'eod-report',
    title: '日报提交与知识归档',
    promptText:
      '基于今日开发排障记录调用 fde_submit_daily_report 提交日报，并提取 1 份排障 SOP 写入知识库。',
  },
];

const HANDBOOK_MODULES: Array<{
  view: WorkbenchView;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  audience: string;
  steps: string[];
}> = [
  {
    view: 'cockpit',
    name: '01. 驾驶舱',
    icon: Compass,
    audience: '组长 / 管理员 / 全员',
    steps: [
      '点击顶部 KPI 指标卡跳转目标或定位高危矿区',
      '在 2.5D 舞台旋转缩放并点击矿区、成员或 AI 员工核查详情',
      '通过「跨区调度」转移超载任务，支持光束预览与撤销',
    ],
  },
  {
    view: 'requirements',
    name: '02. 需求',
    icon: Inbox,
    audience: '一线 FDE / 业务 BP / 组长',
    steps: [
      '点击「登记原始需求」录入客户原声、来源渠道与提出部门',
      '在列表或详情中点击「规划到目标」新建目标或并入已有目标',
      '生成双向关联编号（如 REQ-2026-01），实现从原声到目标追溯',
    ],
  },
  {
    view: 'goals',
    name: '03. 目标',
    icon: Target,
    audience: '全员 / 导师 / 组长',
    steps: [
      '按「周目标 / 月目标 / 试用期」分组并管理多维表格',
      '在任意目标行右键呼出菜单：快速完成 / 添加子任务 / 复制 / 删除',
      '勾选子任务（KR）自动重算目标进度百分比',
    ],
  },
  {
    view: 'reports',
    name: '04. 日报',
    icon: FileText,
    audience: '全员 + 蜂一至蜂四',
    steps: [
      '在 2026 年度日历热力图点击任意日期下钻当天日报明细',
      '通过「录入日报」粘贴文本自动解析风险、待办与知识沉淀',
      '点击「AI 生成今日日报」触发蜂一至蜂四提交当日述职日报',
    ],
  },
  {
    view: 'knowledge',
    name: '05. 知识',
    icon: FolderGit2,
    audience: '全员 / 蜂二',
    steps: [
      '左侧目录树按 6 大分类与 1F–10F 子目录逐级定位资产',
      '右侧面包屑支持在总库网格、子目录与文档详情间切换',
      '录入资产后实时同步至 2.5D 知识巨塔对应楼层',
    ],
  },
  {
    view: 'members',
    name: '06. 成员',
    icon: Users,
    audience: '组长 / 导师 / 成员',
    steps: [
      '「成员画像」查看真人成员负荷与 AI 员工巡检状态',
      '「培养体系」对照 L1–L4 职级标准与训练营通关门禁',
      '「一人一档」维护初始画像、职级差距、学习/实战计划与评价',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'MCP 客户端如何区分用户权限？',
    a: '配置中的 FDE_API_TOKEN 与账号角色绑定。bp_viewer 仅可执行只读查询工具；写入与调度工具在网关层按角色拦截。',
  },
  {
    q: '「业务方只读」账号为何无法执行跨区调度？',
    a: 'bp_viewer 仅开放查看驾驶舱、项目、需求与知识目录权限；如需调派成员任务，请退出并使用组长或管理员账号重新登录。',
  },
  {
    q: '修改的数据保存在哪里？如何还原？',
    a: '所有数据与个人设置实时持久化至服务端 SQLite 数据库（Next.js API 事务写入）。组长或管理员点击左下角「重置数据」即可恢复初始示例数据。',
  },
  {
    q: '蜂一至蜂四 AI 员工各自承担什么职责？',
    a: '蜂一归集日报与风险；蜂二巡检 1F–10F 知识资产；蜂三盯防项目 SLA 阻塞；蜂四测算全员负荷余量并给出调派建议。',
  },
];

export function HelpManualView({
  currentUser,
  projects,
  memberMetrics,
  aiAgents,
  requirements,
  workGoals,
  dailyReports,
  knowledgeLayers,
  apiBaseUrl,
  onNavigateView,
  onNotify,
}: HelpManualViewProps) {
  const [activeTab, setActiveTab] = useState<HelpTab>('mcp');
  const [clientType, setClientType] = useState<McpClientType>('cursor');
  const [selectedToolId, setSelectedToolId] = useState<string>(MCP_TOOLS[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sandboxOutput, setSandboxOutput] = useState<{
    toolName: string;
    executedAt: string;
    status: 'ok' | 'forbidden';
    payload: unknown;
  } | null>(null);
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const selectedTool = useMemo(
    () => MCP_TOOLS.find((t) => t.id === selectedToolId) ?? MCP_TOOLS[0],
    [selectedToolId],
  );

  const copyText = (key: string, content: string, label: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(content).catch(() => {});
    }
    setCopiedKey(key);
    onNotify(`已复制「${label}」`);
    window.setTimeout(() => {
      setCopiedKey((cur) => (cur === key ? null : cur));
    }, 2000);
  };

  const resolvedBaseUrl = (
    apiBaseUrl?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  ).replace(/\/+$/, '');

  const mcpConfigJson = useMemo(() => {
    const tokenPlaceholder = `fde_${currentUser.role}_${currentUser.id.replace(/[^a-z0-9]/gi, '')}_token`;
    const workspaceSlug = 'fde-ops-prod';
    if (clientType === 'sse') {
      return JSON.stringify(
        {
          endpoint: resolvedBaseUrl ? `${resolvedBaseUrl}/api/mcp/sse` : '/api/mcp/sse',
          transport: 'streamable-http',
          headers: {
            Authorization: `Bearer ${tokenPlaceholder}`,
            'X-FDE-Workspace': workspaceSlug,
          },
        },
        null,
        2,
      );
    }

    const serverConfig = {
      command: 'npx',
      args: ['-y', '@fde-ops/mcp-server@latest'],
      env: {
        FDE_API_ENDPOINT: resolvedBaseUrl,
        FDE_API_TOKEN: tokenPlaceholder,
        FDE_WORKSPACE_ID: workspaceSlug,
        FDE_DEFAULT_ROLE: currentUser.role,
      },
    };

    if (clientType === 'windsurf') {
      return JSON.stringify(
        {
          mcpServers: {
            'fde-workbench': {
              ...serverConfig,
              disabled: false,
              autoApprove: ['fde_get_cockpit_snapshot', 'fde_search_knowledge_tower'],
            },
          },
        },
        null,
        2,
      );
    }

    return JSON.stringify(
      {
        mcpServers: {
          'fde-workbench': serverConfig,
        },
      },
      null,
      2,
    );
  }, [clientType, currentUser]);

  const handleRunSandboxTool = (tool: McpToolDef) => {
    const nowTime = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    const isAllowed = tool.allowedRoles.includes(currentUser.role);
    if (!isAllowed) {
      setSandboxOutput({
        toolName: tool.name,
        executedAt: nowTime,
        status: 'forbidden',
        payload: {
          error: 'PERMISSION_DENIED',
          role: currentUser.role,
          allowedRoles: tool.allowedRoles,
        },
      });
      return;
    }

    let payload: unknown;
    if (tool.id === 'cockpit-snapshot') {
      payload = {
        workspace: currentUser.workspaceName,
        snapshotAt: `2026-12-06 ${nowTime}`,
        bottleneckProjects: projects
          .filter((p) => p.status !== 'nominal')
          .map((p) => ({
            code: p.code,
            name: p.name,
            status: p.status,
            progressPct: p.progress,
            slaDaysLeft: p.slaDaysLeft,
            blocker: p.blockerSummary ?? '待核验',
          })),
        overloadedMembers: memberMetrics
          .filter((m) => m.loadPct > 100)
          .map((m) => ({
            name: m.member.name,
            loadPct: m.loadPct,
            assignedHours: m.assignedHours,
            capacityHours: m.member.capacityHours,
          })),
        activeAiAgents: aiAgents.map((a) => ({
          name: a.name,
          role: a.role,
          status: a.status,
          tasksCompletedToday: a.tasksCompletedToday,
        })),
      };
    } else if (tool.id === 'register-requirement') {
      payload = {
        dryRun: true,
        code: `REQ-2026-${String(requirements.length + 1).padStart(2, '0')}`,
        status: 'new',
        input: tool.sampleArgs,
      };
    } else if (tool.id === 'plan-goal') {
      const sampleReq = requirements[0];
      payload = {
        dryRun: true,
        linkedRequirement: sampleReq?.code ?? 'REQ-2026-01',
        goal: {
          title: tool.sampleArgs.title,
          cadence: 'weekly',
          periodLabel: '2026 W49',
          totalGoalsInBoard: workGoals.length,
        },
      };
    } else if (tool.id === 'submit-daily-report') {
      payload = {
        dryRun: true,
        date: '2026-12-06',
        totalReports: dailyReports.length,
        knowledgeTarget: '3F 技术资料',
      };
    } else if (tool.id === 'search-knowledge') {
      const targetLayers = knowledgeLayers.filter((l) =>
        ['skills', 'tools', 'ai-trends'].includes(l.id),
      );
      const matchedItems = targetLayers.flatMap((l) =>
        l.items.slice(0, 2).map((it) => ({
          floor: `${l.floorNumber}F · ${l.name}`,
          title: it.title,
          updatedAt: it.updatedAt,
        })),
      );
      payload = {
        query: tool.sampleArgs,
        totalMatches: matchedItems.length,
        items: matchedItems,
      };
    } else {
      const overloaded = memberMetrics.filter((m) => m.loadPct > 100);
      const candidates = [...memberMetrics]
        .filter((m) => m.freeHours > 0)
        .sort((a, b) => b.freeHours - a.freeHours)
        .slice(0, 2);
      payload = {
        overloadedCount: overloaded.length,
        recommendedTransfers: candidates.map((c) => ({
          toMember: c.member.name,
          loadPct: c.loadPct,
          freeHours: c.freeHours,
          suggestedHours: Math.min(8, c.freeHours),
        })),
      };
    }

    setSandboxOutput({
      toolName: tool.name,
      executedAt: nowTime,
      status: 'ok',
      payload,
    });
  };

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q),
    );
  }, [faqQuery]);

  const clientMeta = CLIENT_META[clientType];
  const toolAllowedForCurrentUser = selectedTool.allowedRoles.includes(currentUser.role);

  return (
    <div
      className="space-y-4"
      data-testid="help-manual-view"
      data-view="help"
      data-help-tab={activeTab}
      data-user-role={currentUser.role}
    >
      {/* Clean Navigation Bar */}
      <div className="bg-background-primary-default border border-border-button-default rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
          role="tablist"
          aria-label="帮助手册分类"
        >
          {(
            [
              { id: 'mcp', label: 'MCP 接入与工具', icon: Terminal },
              { id: 'handbook', label: '模块手册', icon: BookOpen },
              { id: 'rbac_faq', label: '权限与问答', icon: ShieldCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`help-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-background-primary-default text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs font-mono-tabular text-text-secondary">
          <span>Tools {MCP_TOOLS.length}</span>
          <span>Resources {MCP_RESOURCES.length}</span>
          <span>
            可用权限{' '}
            {MCP_TOOLS.filter((t) => t.allowedRoles.includes(currentUser.role)).length}/
            {MCP_TOOLS.length} ({currentUser.role})
          </span>
        </div>
      </div>

      {/* TAB 1: MCP INTEGRATION & SANDBOX */}
      {activeTab === 'mcp' && (
        <div className="space-y-4">
          {/* 01. Client Config Generator */}
          <section
            className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden"
            data-mcp-client={clientType}
          >
            <div className="px-5 py-3.5 border-b border-border-button-default flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-text-primary">01. 客户端配置</h2>
              <div
                className="flex items-center gap-1 p-1 bg-background-tertiary-default rounded-lg"
                role="tablist"
                aria-label="MCP 客户端类型"
              >
                {(Object.keys(CLIENT_META) as McpClientType[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    role="tab"
                    aria-selected={clientType === cid}
                    onClick={() => setClientType(cid)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      clientType === cid
                        ? 'bg-background-primary-default text-text-primary shadow-xs'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {CLIENT_META[cid].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
              {/* Left: Structured Connection Spec */}
              <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 text-xs">
                <dl className="divide-y divide-separator-border">
                  <div className="py-2.5 flex items-start justify-between gap-4">
                    <dt className="text-text-tertiary shrink-0">配置文件</dt>
                    <dd className="font-mono-tabular text-text-primary text-right break-all">
                      {clientMeta.configPath}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-text-tertiary shrink-0">传输协议</dt>
                    <dd className="font-mono-tabular text-text-primary">{clientMeta.transport}</dd>
                  </div>
                  <div className="py-2.5 flex items-start justify-between gap-4">
                    <dt className="text-text-tertiary shrink-0">服务入口</dt>
                    <dd className="font-mono-tabular text-text-primary text-right break-all">
                      {clientMeta.command}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-text-tertiary shrink-0">绑定账号</dt>
                    <dd className="font-medium text-text-primary">
                      {currentUser.name} · {currentUser.role}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-text-tertiary shrink-0">权限范围</dt>
                    <dd className="font-mono-tabular text-accent-700 font-medium">
                      {currentUser.role === 'bp_viewer'
                        ? '只读查询'
                        : currentUser.role === 'member'
                        ? '读写（不含跨区调度）'
                        : '全量读写与调度'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right: JSON Config Output */}
              <div className="lg:col-span-7 p-5 bg-accent-950 text-accent-100 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-accent-800">
                  <span className="text-xs font-mono-tabular text-text-tertiary">
                    {clientMeta.configPath}
                  </span>
                  <button
                    type="button"
                    data-testid="copy-mcp-config-btn"
                    onClick={() => copyText('mcp-config', mcpConfigJson, 'MCP 配置')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-accent-900 hover:bg-accent-800 text-accent-100 rounded-md transition-colors cursor-pointer"
                  >
                    {copiedKey === 'mcp-config' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-state-success-base" />
                        <span>已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>复制配置</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-3 text-xs font-mono-tabular leading-relaxed overflow-x-auto text-state-success-base">
                  {mcpConfigJson}
                </pre>
              </div>
            </div>
          </section>

          {/* 02. Interactive MCP Tools & Sandbox */}
          <section
            className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden"
            data-selected-tool={selectedTool.name}
            data-tool-allowed={String(toolAllowedForCurrentUser)}
          >
            <div className="px-5 py-3.5 border-b border-border-button-default flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-primary">02. MCP Tools</h2>
              <span className="text-xs text-text-tertiary font-mono-tabular">
                {MCP_TOOLS.length} Tools
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-button-default">
              {/* Tool List */}
              <div className="lg:col-span-4 divide-y divide-separator-border" role="listbox" aria-label="MCP 工具列表">
                {MCP_TOOLS.map((tool) => {
                  const active = tool.id === selectedTool.id;
                  const permitted = tool.allowedRoles.includes(currentUser.role);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-testid={`mcp-tool-item-${tool.id}`}
                      data-tool-name={tool.name}
                      data-tool-access={tool.access}
                      onClick={() => setSelectedToolId(tool.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        active ? 'bg-accent-50/70' : 'hover:bg-background-secondary-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-text-primary truncate">
                          {tool.name}
                        </span>
                        <span
                          className={`text-[11px] font-medium shrink-0 ${
                            tool.access === 'read' ? 'text-state-success-text' : 'text-status-yellow-text'
                          }`}
                        >
                          {tool.access === 'read' ? '只读' : '写入'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-text-tertiary">
                        <span>{tool.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={permitted ? 'text-text-tertiary' : 'text-text-error-primary font-medium'}>
                          {permitted ? '有权限' : '受限'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tool Contract & Live Dry-Run */}
              <div className="lg:col-span-8 p-5 space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-text-tertiary">
                      <span>{selectedTool.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedTool.access === 'read' ? '只读' : '写入'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{selectedTool.allowedRoles.join(' / ')}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold font-mono-tabular text-text-primary">
                      {selectedTool.name}
                    </h3>
                    <p className="mt-1 text-text-secondary">{selectedTool.summary}</p>
                  </div>

                  <button
                    type="button"
                    data-testid="run-mcp-sandbox-btn"
                    onClick={() => handleRunSandboxTool(selectedTool)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>模拟调用</span>
                  </button>
                </div>

                {/* Sample Prompt Row */}
                <div className="p-3 bg-background-secondary-default border border-border-button-default rounded-lg flex items-center justify-between gap-3">
                  <span className="text-text-primary truncate">{selectedTool.samplePrompt}</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(`prompt-${selectedTool.id}`, selectedTool.samplePrompt, '调用指令')
                    }
                    className="px-2.5 py-1 text-[11px] font-medium text-text-secondary bg-background-primary-default border border-border-button-default hover:bg-background-tertiary-default rounded cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {copiedKey === `prompt-${selectedTool.id}` ? '已复制' : '复制指令'}
                  </button>
                </div>

                {/* Input Parameters Table */}
                <div className="border border-border-button-default rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-background-secondary-default text-[11px] text-text-tertiary border-b border-border-button-default">
                      <tr>
                        <th className="py-2 px-3 font-medium">参数</th>
                        <th className="py-2 px-3 font-medium">类型</th>
                        <th className="py-2 px-3 font-medium">必填</th>
                        <th className="py-2 px-3 font-medium">说明</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-separator-border text-xs">
                      {selectedTool.params.map((p) => (
                        <tr key={p.name}>
                          <td className="py-2 px-3 font-mono-tabular font-semibold text-text-primary">
                            {p.name}
                          </td>
                          <td className="py-2 px-3 font-mono-tabular text-text-secondary">{p.type}</td>
                          <td className="py-2 px-3">
                            <span
                              className={
                                p.required ? 'text-accent-700 font-medium' : 'text-text-tertiary'
                              }
                            >
                              {p.required ? '是' : '否'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-text-secondary">{p.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Sandbox Execution Output */}
                {sandboxOutput && sandboxOutput.toolName === selectedTool.name && (
                  <div
                    data-testid="mcp-sandbox-result"
                    data-sandbox-status={sandboxOutput.status}
                    className="bg-accent-950 text-accent-100 rounded-lg p-4 space-y-2 border border-accent-800"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-mono-tabular font-semibold ${
                          sandboxOutput.status === 'ok' ? 'text-state-success-base' : 'text-text-error-primary'
                        }`}
                      >
                        {sandboxOutput.status === 'ok' ? '200 OK' : '403 FORBIDDEN'}
                      </span>
                      <span className="font-mono-tabular text-text-tertiary">
                        {sandboxOutput.executedAt}
                      </span>
                    </div>
                    <pre className="text-[11px] font-mono-tabular leading-relaxed overflow-x-auto max-h-64 text-text-disabled">
                      {JSON.stringify(sandboxOutput.payload, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 03 & 04. Resources + Prompts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5 flex flex-col justify-between">
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-text-primary">03. MCP Resources</h2>
                <div className="divide-y divide-separator-border">
                  {MCP_RESOURCES.map((res) => (
                    <div key={res.uri} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono-tabular font-semibold text-accent-700 truncate">
                          {res.uri}
                        </div>
                        <div className="text-text-secondary mt-0.5">{res.name}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(res.uri, res.uri, 'Resource URI')}
                        className="px-2 py-1 text-[11px] text-text-secondary bg-background-secondary-default hover:bg-background-tertiary-default border border-border-button-default rounded cursor-pointer shrink-0"
                      >
                        {copiedKey === res.uri ? '已复制' : '复制'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-text-primary">04. MCP Prompts</h2>
              <div className="divide-y divide-separator-border">
                {MCP_PROMPTS.map((pr) => (
                  <div key={pr.id} className="py-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-text-primary">{pr.title}</span>
                      <button
                        type="button"
                        onClick={() => copyText(pr.id, pr.promptText, pr.title)}
                        className="px-2 py-1 text-[11px] text-text-secondary bg-background-secondary-default hover:bg-background-tertiary-default border border-border-button-default rounded cursor-pointer shrink-0"
                      >
                        {copiedKey === pr.id ? '已复制' : '复制'}
                      </button>
                    </div>
                    <div className="p-2.5 bg-background-secondary-default border border-border-button-default rounded text-[11px] text-text-secondary leading-relaxed">
                      {pr.promptText}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCT HANDBOOK */}
      {activeTab === 'handbook' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {HANDBOOK_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <section
                  key={mod.view}
                  data-handbook-view={mod.view}
                  className="bg-background-primary-default border border-border-button-default rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-background-tertiary-default text-text-secondary rounded-lg shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-text-primary">{mod.name}</h3>
                          <div className="text-xs text-text-tertiary">{mod.audience}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateView(mod.view)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-accent-700 bg-accent-50 hover:bg-accent-100 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <span>前往</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <ol className="space-y-1.5 text-xs text-text-secondary leading-relaxed list-decimal list-inside">
                      {mod.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </section>
              );
            })}
          </div>

          <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-status-purple-text" />
              <h3 className="text-sm font-semibold text-text-primary">AI 数字员工编队</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {aiAgents.map((agent) => (
                <div
                  key={agent.id}
                  data-agent-id={agent.id}
                  className="p-3.5 bg-background-secondary-default border border-border-button-default rounded-lg space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-text-primary">
                      {agent.name} · {agent.role}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-text-tertiary">
                      {agent.code}
                    </span>
                  </div>
                  <p className="text-text-secondary leading-relaxed">{agent.currentJob}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: RBAC MATRIX & FAQ */}
      {activeTab === 'rbac_faq' && (
        <div className="space-y-4">
          <section className="bg-background-primary-default border border-border-button-default rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border-button-default">
              <h2 className="text-sm font-semibold text-text-primary">角色权限矩阵</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-background-secondary-default text-text-secondary border-b border-border-button-default">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">能力 / 模块</th>
                    <th className="py-2.5 px-4 font-semibold">管理员 (admin)</th>
                    <th className="py-2.5 px-4 font-semibold">组长 (lead)</th>
                    <th className="py-2.5 px-4 font-semibold">成员 (member)</th>
                    <th className="py-2.5 px-4 font-semibold">业务方 (bp_viewer)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator-border">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-text-primary">驾驶舱与项目核查</td>
                    <td className="py-2.5 px-4 text-state-success-text">全部可看</td>
                    <td className="py-2.5 px-4 text-state-success-text">全部可看</td>
                    <td className="py-2.5 px-4 text-state-success-text">全部可看</td>
                    <td className="py-2.5 px-4 text-state-success-text">只读</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-text-primary">需求登记与目标规划</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-text-tertiary">只读</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-text-primary">跨区调度与 MCP 调度</td>
                    <td className="py-2.5 px-4 text-state-success-text">允许</td>
                    <td className="py-2.5 px-4 text-state-success-text">允许</td>
                    <td className="py-2.5 px-4 text-status-yellow-text">仅提请</td>
                    <td className="py-2.5 px-4 text-text-error-primary font-medium">禁止</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-text-primary">日报提交与知识归档</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-state-success-text">读写</td>
                    <td className="py-2.5 px-4 text-text-tertiary">只读</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-text-primary">AI 员工启停与成长评价</td>
                    <td className="py-2.5 px-4 text-state-success-text">全部</td>
                    <td className="py-2.5 px-4 text-state-success-text">评价与编排</td>
                    <td className="py-2.5 px-4 text-text-tertiary">本人档案</td>
                    <td className="py-2.5 px-4 text-text-tertiary">不可见</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-background-primary-default border border-border-button-default rounded-xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-sm font-semibold text-text-primary">常见问题</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="搜索常见问题"
                  value={faqQuery}
                  onChange={(e) => setFaqQuery(e.target.value)}
                  placeholder="搜索问题..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                />
              </div>
            </div>

            <div className="divide-y divide-separator-border border border-border-button-default rounded-lg">
              {filteredFaqs.length === 0 ? (
                <div className="p-6 text-center text-xs text-text-tertiary">无匹配问题</div>
              ) : (
                filteredFaqs.map((item, idx) => {
                  const expanded = openFaqIdx === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenFaqIdx(expanded ? null : idx)}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-background-secondary-default transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-text-primary">{item.q}</span>
                        {expanded ? (
                          <ChevronDown className="w-4 h-4 text-text-tertiary shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-text-tertiary shrink-0" />
                        )}
                      </button>
                      {expanded && (
                        <div className="px-4 pb-3.5 text-xs text-text-secondary leading-relaxed">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
