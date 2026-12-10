import type {
  FdeRankTier,
  GoalCadence,
  KnowledgeCategory,
  KnowledgeCategoryMeta,
  KnowledgeLayerId,
  TrainingTrack,
  UserSettings,
} from '../types/fde';

export const GOAL_MONTH_OPTIONS = [
  { key: '2026-12', label: '2026年12月 (本月)' },
  { key: '2027-01', label: '2027年01月 (下月规划)' },
  { key: '2026-11', label: '2026年11月 (上月复盘)' },
] as const;

export const GOAL_WEEK_OPTIONS = [
  { key: '2026-W49', label: '第49周 · 11/30–12/06 (本周)' },
  { key: '2026-W50', label: '第50周 · 12/07–12/13 (下周)' },
  { key: '2026-W48', label: '第48周 · 11/23–11/29 (上周)' },
] as const;

export const GOAL_PROBATION_OPTIONS = [
  { key: 'PROB-M1', label: '试用期 M1 · 业务融入与基线建立' },
  { key: 'PROB-M2', label: '试用期 M2 · 独立交付与协同实战' },
  { key: 'PROB-M3', label: '试用期 M3 · 沉淀复用与转正答辩' },
] as const;


export const KNOWLEDGE_CATEGORIES: KnowledgeCategoryMeta[] = [
  {
    id: '业务',
    label: '业务',
    description: '业务 BP 合规红线、跨部门调研模板、部门 SOP 与流程基线',
    layerIds: ['norms', 'templates'],
    defaultLayerId: 'templates',
  },
  {
    id: '方法论',
    label: '方法论',
    description: 'FDE 需求洞察、端到端推进心法、一线排障复盘与工程博客',
    layerIds: ['blogs'],
    defaultLayerId: 'blogs',
  },
  {
    id: 'Agent&skill',
    label: 'Agent&skill',
    description: 'Prompt 技能包、多蜂 Agent 编排规范、MCP 与行业前沿动态',
    layerIds: ['skills', 'ai-trends'],
    defaultLayerId: 'skills',
  },
  {
    id: '工程资产',
    label: '工程资产',
    description: '核心代码仓、主数据契约、RAG 评测基准套件与本地调试工具',
    layerIds: ['tech-docs', 'tools', 'repos'],
    defaultLayerId: 'repos',
  },
  {
    id: '案例库',
    label: '案例库',
    description: '标杆项目交付复盘、召回调优案例与端到端闭环实例',
    layerIds: ['cases'],
    defaultLayerId: 'cases',
  },
  {
    id: '学习库',
    label: '学习库',
    description: '新人训练营课件、业务 BP 赋能手册与灰度操作演练教材',
    layerIds: ['training'],
    defaultLayerId: 'training',
  },
];

export function getKnowledgeCategoryByLayerId(layerId: KnowledgeLayerId): KnowledgeCategory {
  const matched = KNOWLEDGE_CATEGORIES.find((cat) => cat.layerIds.includes(layerId));
  return matched?.id ?? '工程资产';
}


export const FDE_RANK_SYSTEM: FdeRankTier[] = [
  {
    code: 'FDE-L1',
    name: '见习交付工程师',
    focus: '单模块联调 · 遵循合规基线 · 完成试用期通关',
    minMonths: 0,
    requirements: [
      '掌握企微交互、RAG 基础调用与团队日报四要素规范',
      '在导师带教下独立完成至少 1 个子模块开发或现场排障',
      '试用期 3 个月内沉淀 ≥ 2 篇知识资产入塔',
    ],
    deliverableBenchmark: '按 SLA 完成既定任务，无涉敏违规事件',
  },
  {
    code: 'FDE-L2',
    name: '独立交付工程师 (FDE)',
    focus: '端到端负责单一 AI 矿区 · 自主拆解里程碑与压测上线',
    minMonths: 6,
    requirements: [
      '端到端闭环 1 个核心 AI 应用（如端到端报修 / 诉讼 / 企微助手）',
      '具备异常状态机设计与客户现场灰度培训交付能力',
      '累计沉淀 ≥ 5 篇案例 / 工具 / Skill 并被团队复用',
    ],
    deliverableBenchmark: '所负责矿区月度目标达成率 ≥ 85%，客户满意度稳健',
  },
  {
    code: 'FDE-L3',
    name: '高级架构师 / 业务 BP',
    focus: '跨多部门复杂架构统筹 · 高危卡点攻坚 · 承担导师带教',
    minMonths: 18,
    requirements: [
      '主导 2+ 跨部门复杂协同项目或核心公共底座（如峰哥知识库）',
      '能够独立拆解业务 BP 组织级阻塞并制定主数据/合规标准',
      '至少担任 1 名 L1/L2 成员导师，推动新人按期转正或晋升',
    ],
    deliverableBenchmark: '沉淀可复制方案模板，支撑待补位部门快速复制落地',
  },
  {
    code: 'FDE-L4',
    name: '首席 FDE 专家',
    focus: '组织级 AI 工程方法论定型 · 跨矿区资源调度与前沿架构演进',
    minMonths: 36,
    requirements: [
      '主导全公司级 AI Agent 与知识库架构演进方向',
      '建立业务 BP 标准化体系并培养多位 L3 骨干',
      '输出行业级标杆案例与工程资产体系',
    ],
    deliverableBenchmark: '显著提升团队整体人效与 AI Agent 协同吞吐率',
  },
];

export const TRAINING_SYSTEM_TRACKS: TrainingTrack[] = [
  {
    id: 'track-probation',
    stageLabel: '0–90 天 · 试用期通关',
    title: 'FDE 新人 30-60-90 天入轨训练营',
    targetAudience: 'FDE-L1 / 试用期新成员（立夫、新入职 BP）',
    durationLabel: '12 周三阶段里程碑',
    courses: [
      'M1：1F 数据安全合规红线 + 9F 核心仓库环境搭建与沙盒联调',
      'M2：跟随导师参与真实矿区驻场，独立承接端到端模块上线',
      'M3：完成 1 次全组复盘分享 + 沉淀 Skill/博客并参加转正答辩',
    ],
    assessmentGate: 'M1/M2/M3 三项试用期目标全部达成 + 导师评分 ≥ 符合预期',
  },
  {
    id: 'track-bp',
    stageLabel: '专项营 A · 业务 BP 赋能',
    title: '跨部门需求洞察与流程基线建模工作坊',
    targetAudience: '业务 BP 组及意向转 BP 的 FDE-L2 成员',
    durationLabel: '4 周实战冲刺',
    courses: [
      '《FDE 业务 BP 组跨部门需求访谈实战手册》精读与角色演练',
      '多部门主数据口径冲突化解与涉敏脱敏检查清单实操',
      '待补位部门（法务/财务/销售支持）快速摸底诊断模板输出',
    ],
    assessmentGate: '输出 1 份跨部门架构蓝图与流程基线文档入库 2F 方案模板层',
  },
  {
    id: 'track-ai-eng',
    stageLabel: '专项营 B · AI 工程深化',
    title: 'RAG 精度调优与多蜂 Agent 编排进阶',
    targetAudience: 'AI 项目组骨干（L2 → L3 晋升通道）',
    durationLabel: '6 周工程实践',
    courses: [
      '混合检索重排、多跳证据链对齐与 420+ 基准数据集回归评测',
      'MCP 工具安全沙盒协议与高并发企微交互卡片回调幂等设计',
      '蜂一–蜂四协同 Skill 编写与自动化巡检链路接入',
    ],
    assessmentGate: '核心评测指标提升 ≥ 8% 并贡献 1 个公共 Skill 或工程 Tool',
  },
  {
    id: 'track-mentor',
    stageLabel: '专项营 C · 导师认证',
    title: 'FDE 骨干导师带教与知识萃取认证',
    targetAudience: 'FDE-L3 及预备晋升核心骨干',
    durationLabel: '持续带教周期',
    courses: [
      '如何制定一人一档《能力差距—学习—实战》闭环培养计划',
      '超载风险识别与跨区矿箱合理分流（结合蜂四调度策略）',
      '高频访问知识层（7F/9F）与低存量层（2F/6F）双周复盘萃取方法',
    ],
    assessmentGate: '所带教成员按期达成目标且阶段评价均为符合预期及以上',
  },
];


export const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultView: 'cockpit',
  defaultPerspective: 'isometric',
  autoLiveStreaming: true,
  compactDensity: false,
  dailyReportReminderTime: '18:00',
  overloadThresholdPct: 100,
  aiReportStyle: 'detailed',
  notifyWecom: true,
  notifyInApp: true,
  notifyEmailDigest: false,
  soundAlertOnSla: true,
  wecomWebhookAlias: 'FDE-OPS-企微协同机器人',
  // 用户 token 由服务端按账号生成，不能进入客户端默认配置。
  mcpPersonalToken: '',
  mcpAutoApproveRead: true,
};
