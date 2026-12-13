import type { DailyReportEntry } from '../../types/fde';

const RECENT_DETAILED_REPORTS: DailyReportEntry[] = [
  // 2026-12-06 AI Agent 员工当日日报 + 部分人类日报
  {
    id: 'dr-agent-01',
    date: '2026-12-06',
    time: '19:00',
    authorType: 'agent',
    memberId: 'agent-fengyi',
    projectId: 'proj-ai-wecom',
    summary: '【蜂一 · 日报收集 Agent】已完成全组 7 名人类 FDE 与 4 名 AI 员工日报自动催交与四要素结构化归集，抽取高危风险 3 条、待办 8 项。',
    monthlyGoalDelta: 2,
    risks: [],
    todos: [
      { id: 'td-ag-01', text: '明日 18:00 自动核验产研数主数据清洗待办闭环情况', done: false, priority: '中' },
    ],
    knowledgeDocs: [],
  },
  {
    id: 'dr-agent-02',
    date: '2026-12-06',
    time: '19:02',
    authorType: 'agent',
    memberId: 'agent-fenger',
    projectId: 'proj-ai-fengge',
    summary: '【蜂二 · 知识库统计 Agent】今日巡检中央知识巨塔 10 层存量与调用热度，标定 7F 技能(162次/日) 与 9F 代码仓(154次/日) 为高热层，提示 2F/6F 待补齐。',
    monthlyGoalDelta: 3,
    risks: [],
    todos: [
      { id: 'td-ag-02', text: '联动明安与存中补充 2F 方案模板与 6F 培训材料基线', done: false, priority: '中' },
    ],
    knowledgeDocs: [
      { id: 'kn-ag-01', title: '《知识塔 12 月第 1 周存量与热层巡检简报》', docType: '实施清单' },
    ],
  },
  {
    id: 'dr-agent-03',
    date: '2026-12-06',
    time: '19:04',
    authorType: 'agent',
    memberId: 'agent-fengsan',
    projectId: 'proj-ai-delivery',
    summary: '【蜂三 · 项目跟进 Agent】全天盯防 7 大矿区里程碑与 SLA 倒计时，已向端到端交付(SLA 3天)与产研数三端协同发送企微督办提醒。',
    monthlyGoalDelta: 2,
    risks: [
      {
        id: 'rk-ag-01',
        text: '蜂三自动监测：端到端交付卡点与产研数主数据节点仍存在跨组联调排队风险',
        severity: 'warning',
        resolved: false,
      },
    ],
    todos: [],
    knowledgeDocs: [],
  },
  {
    id: 'dr-agent-04',
    date: '2026-12-06',
    time: '19:05',
    authorType: 'agent',
    memberId: 'agent-fengsi',
    projectId: 'proj-bp-rnd',
    summary: '【蜂四 · 负荷调度 Agent】今日测算全组人效水位，识别楚客(115%)与墨轲(108%)超载工位，生成立夫/田横跨区机动支援推荐单 2 份。',
    monthlyGoalDelta: 2,
    risks: [],
    todos: [
      { id: 'td-ag-03', text: '跟进明日早会确认楚客主数据脚本分流转派落地', done: false, priority: '高' },
    ],
    knowledgeDocs: [],
  },
  {
    id: 'dr-01',
    date: '2026-12-02',
    time: '18:35',
    authorType: 'member',
    memberId: 'fde-chuke',
    projectId: 'proj-bp-rnd',
    summary: '完成产品设计部与技术研发部需求链路打通，数据管理部主数据口径存在多套历史映射冲突。',
    monthlyGoalDelta: 4,
    risks: [
      {
        id: 'rk-01',
        text: '一人并行承接产品设计/技术研发/数据管理三部 BP，数据口径校验积压引发进度滞后',
        severity: 'critical',
        resolved: false,
      },
    ],
    todos: [
      { id: 'td-01', text: '将主数据口径清洗脚本分流给空闲 AI 项目组成员协助联调', done: false, priority: '高' },
      { id: 'td-02', text: '与研发负责人确认代码影响面分析灰度范围', done: true, priority: '中' },
    ],
    knowledgeDocs: [
      { id: 'kn-01', title: '《产研数三端需求协同与主数据口径规范 SOP》', docType: '排障 SOP' },
    ],
  },
  {
    id: 'dr-02',
    date: '2026-12-02',
    time: '18:20',
    authorType: 'member',
    memberId: 'fde-moke',
    projectId: 'proj-ai-delivery',
    summary: '完成端到端交付总线 6 个关键里程碑事件接入，异常卡点自动推送卡片仍在排队联调。',
    monthlyGoalDelta: 5,
    risks: [
      {
        id: 'rk-02',
        text: '交付链路异常告警与企微推送耦合度高，单人负荷达 108% 距 SLA 仅剩 3 天',
        severity: 'critical',
        resolved: false,
      },
    ],
    todos: [
      { id: 'td-03', text: '联系立夫协助接入企微助手交付卡点通知卡片', done: false, priority: '高' },
    ],
    knowledgeDocs: [
      { id: 'kn-02', title: '《端到端交付里程碑卡点状态机设计复盘》', docType: '架构复盘' },
    ],
  },
  {
    id: 'dr-03',
    date: '2026-12-02',
    time: '18:05',
    authorType: 'member',
    memberId: 'fde-cunzhong',
    projectId: 'proj-bp-overseas',
    summary: '完成海外拓展部首期业务流程基线调研，整理出跨境数据出境涉敏字段清单。',
    monthlyGoalDelta: 6,
    risks: [
      {
        id: 'rk-03',
        text: '法务风控+合规部 BP 岗位待定中，跨境合规评审缺少专职 BP 对接',
        severity: 'warning',
        resolved: false,
      },
    ],
    todos: [
      { id: 'td-04', text: '约基定（诉讼组）临时协助复核跨境合同合规字段', done: false, priority: '高' },
    ],
    knowledgeDocs: [
      { id: 'kn-03', title: '《海外拓展跨境业务流程与合规检查清单》', docType: '实施清单' },
    ],
  },
  {
    id: 'dr-04',
    date: '2026-12-02',
    time: '17:50',
    authorType: 'member',
    memberId: 'fde-mingan',
    projectId: 'proj-ai-fengge',
    summary: 'AI 助手“峰哥”多部门知识切片召回率提升至 91.4%，并新增 BP 组首批文档索引。',
    monthlyGoalDelta: 8,
    risks: [],
    todos: [
      { id: 'td-05', text: '接入海外拓展部多语种文档增量同步管道', done: false, priority: '中' },
    ],
    knowledgeDocs: [
      { id: 'kn-04', title: '《“峰哥”RAG 混合检索与切片调优架构复盘》', docType: '架构复盘' },
      { id: 'kn-05', title: '《FDE 知识库文档入库标准清单》', docType: '实施清单' },
    ],
  },
  {
    id: 'dr-05',
    date: '2026-12-02',
    time: '17:35',
    authorType: 'member',
    memberId: 'fde-jiding',
    projectId: 'proj-ai-lawsuit',
    summary: '端到端诉讼链路完成证据链抽取自测，支持按时间轴自动定位缺失材料。',
    monthlyGoalDelta: 6,
    risks: [],
    todos: [
      { id: 'td-06', text: '协同海外拓展部复核涉外诉讼文书字段模板', done: false, priority: '中' },
    ],
    knowledgeDocs: [
      { id: 'kn-06', title: '《诉讼文书证据链抽取 Prompt 与校验规范》', docType: '实施清单' },
    ],
  },
  {
    id: 'dr-06',
    date: '2026-12-02',
    time: '17:20',
    authorType: 'member',
    memberId: 'fde-tianheng',
    projectId: 'proj-ai-repair',
    summary: '端到端报修自动分诊准确率稳定在 89%，备件联动耗时下降 40%，当前负荷充裕可支持跨组支援。',
    monthlyGoalDelta: 7,
    risks: [],
    todos: [
      { id: 'td-07', text: '完成一线运维报修移动端灰度培训', done: true, priority: '常规' },
    ],
    knowledgeDocs: [
      { id: 'kn-07', title: '《端到端报修意图分诊与备件联动排障 SOP》', docType: '排障 SOP' },
    ],
  },
  {
    id: 'dr-07',
    date: '2026-12-02',
    time: '17:10',
    authorType: 'member',
    memberId: 'fde-lifu',
    projectId: 'proj-ai-wecom',
    summary: 'AI 企微助手日报自动汇总通道稳定运行，已预留交付/报修事件卡片推送接口，可随时机动接入。',
    monthlyGoalDelta: 6,
    risks: [],
    todos: [
      { id: 'td-08', text: '配合墨轲完成交付异常企微交互卡片上线', done: false, priority: '高' },
    ],
    knowledgeDocs: [
      { id: 'kn-08', title: '《AI 企微助手主动推送卡片开发手册》', docType: '实施清单' },
    ],
  },
];

function buildAnnualDailyReports2026(): DailyReportEntry[] {
  const humanRoster: Array<{
    id: string;
    projectId: string;
    joinedDate: string;
    summary: string;
  }> = [
    {
      id: 'fde-cunzhong',
      projectId: 'proj-bp-overseas',
      joinedDate: '2026-01-01',
      summary: '推进海外拓展部业务流程梳理、跨境数据脱敏排查与当地试点对接。',
    },
    {
      id: 'fde-chuke',
      projectId: 'proj-bp-rnd',
      joinedDate: '2026-01-01',
      summary: '同步产品、研发与数据三端需求排期，推进主数据口径核对与联调测试。',
    },
    {
      id: 'fde-mingan',
      projectId: 'proj-ai-fengge',
      joinedDate: '2026-01-01',
      summary: '迭代“峰哥”混合检索切片策略并回归 420+ 评测样本，稳步提升召回率。',
    },
    {
      id: 'fde-jiding',
      projectId: 'proj-ai-lawsuit',
      joinedDate: '2026-01-01',
      summary: '优化诉讼卷宗多模态 OCR 抽取准确率，补齐时间轴证据链异常校验。',
    },
    {
      id: 'fde-moke',
      projectId: 'proj-ai-delivery',
      joinedDate: '2026-01-01',
      summary: '联调端到端交付里程碑卡点监控，梳理交付异常状态机与 SLA 预警口径。',
    },
    {
      id: 'fde-tianheng',
      projectId: 'proj-ai-repair',
      joinedDate: '2026-01-01',
      summary: '推进智能报修工单自动分诊训练与一线移动端备件库存联动调试。',
    },
    {
      id: 'fde-lifu',
      projectId: 'proj-ai-wecom',
      joinedDate: '2026-09-01',
      summary: '维护企微主动助手消息网关与交互卡片回调，保障全员日报稳定采集。',
    },
  ];

  const agentRoster: Array<{
    id: string;
    projectId: string;
    launchedDate: string;
    summary: string;
  }> = [
    {
      id: 'agent-fengyi',
      projectId: 'proj-ai-wecom',
      launchedDate: '2026-06-01',
      summary: '【蜂一自动日报】完成当日全员企微日报催交、文本抽取与风险待办结构化入库。',
    },
    {
      id: 'agent-fenger',
      projectId: 'proj-ai-fengge',
      launchedDate: '2026-06-01',
      summary: '【蜂二自动日报】完成知识巨塔 10 层增量索引巡检与高频访问热层统计。',
    },
    {
      id: 'agent-fengsan',
      projectId: 'proj-ai-delivery',
      launchedDate: '2026-07-15',
      summary: '【蜂三自动日报】完成 7 大矿区里程碑进度扫描与临期 SLA 节点提醒推送。',
    },
    {
      id: 'agent-fengsi',
      projectId: 'proj-bp-rnd',
      launchedDate: '2026-08-10',
      summary: '【蜂四自动日报】完成团队实时工时水位测算与跨区机动支援方案评估。',
    },
  ];

  const archived: DailyReportEntry[] = [];
  const coveredKeys = new Set(
    RECENT_DETAILED_REPORTS.map((r) => `${r.date}::${r.authorType ?? 'member'}::${r.memberId}`),
  );

  // Holiday blackout ranges for realistic annual rhythm
  const isHoliday = (iso: string) =>
    iso === '2026-01-01' ||
    (iso >= '2026-02-16' && iso <= '2026-02-22') ||
    (iso >= '2026-05-01' && iso <= '2026-05-05') ||
    (iso >= '2026-10-01' && iso <= '2026-10-07');

  const start = new Date('2026-01-04T00:00:00Z');
  const end = new Date('2026-12-06T00:00:00Z');
  let seq = 0;

  for (let cur = new Date(end); cur >= start; cur.setUTCDate(cur.getUTCDate() - 1)) {
    const iso = cur.toISOString().slice(0, 10);
    const dayOfWeek = cur.getUTCDay(); // 0=Sun, 6=Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const holiday = isHoliday(iso);
    const dayHash =
      cur.getUTCMonth() * 31 + cur.getUTCDate() + cur.getUTCFullYear();

    // Human FDEs submit on workdays (plus occasional sprint Saturday)
    if (!holiday && (!isWeekend || (dayOfWeek === 6 && dayHash % 7 === 0))) {
      humanRoster.forEach((m, idx) => {
        if (iso < m.joinedDate) return;
        // Skip ~10% deterministically for realistic attendance variation
        if ((dayHash + idx * 5) % 11 === 0 && iso !== '2026-12-06') return;
        const key = `${iso}::member::${m.id}`;
        if (coveredKeys.has(key)) return;
        seq += 1;
        archived.push({
          id: `dr-hist-${seq}`,
          date: iso,
          time: `18:${String(10 + idx * 6).padStart(2, '0')}`,
          authorType: 'member',
          memberId: m.id,
          projectId: m.projectId,
          summary: m.summary,
          monthlyGoalDelta: ((dayHash + idx) % 4) + 1,
          risks: [],
          todos: [],
          knowledgeDocs: [],
        });
      });
    }

    // AI Agents submit daily reports after launch (including weekends for automated monitoring)
    agentRoster.forEach((a, idx) => {
      if (iso < a.launchedDate) return;
      if (isWeekend && (dayHash + idx) % 3 !== 0 && iso !== '2026-12-06') return;
      const key = `${iso}::agent::${a.id}`;
      if (coveredKeys.has(key)) return;
      seq += 1;
      archived.push({
        id: `dr-hist-ag-${seq}`,
        date: iso,
        time: `19:0${idx}`,
        authorType: 'agent',
        memberId: a.id,
        projectId: a.projectId,
        summary: a.summary,
        monthlyGoalDelta: 1,
        risks: [],
        todos: [],
        knowledgeDocs: [],
      });
    });
  }

  return [...RECENT_DETAILED_REPORTS, ...archived].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  );
}

export const INITIAL_DAILY_REPORTS: DailyReportEntry[] = buildAnnualDailyReports2026();
