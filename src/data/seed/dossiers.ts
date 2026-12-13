import type { MemberDossier } from '../../types/fde';

export const INITIAL_MEMBER_DOSSIERS: MemberDossier[] = [
  {
    memberId: 'fde-cunzhong',
    initialProfile: {
      joinedDate: '2024-05',
      background: '跨国业务咨询与企业流程数字化背景，熟悉多时区合规与大客户交付治理。',
      entryStrengths: ['跨部门流程梳理', '涉外合规敏感度高', '现场访谈与需求收敛快'],
      initialModeSummary: '初始以海外业务流程调研为主，逐步拓展为业务 BP 组跨部门架构定型负责人。',
    },
    currentRank: 'FDE-L3 · 高级业务 BP',
    targetRank: 'FDE-L4 · 首席 FDE 专家',
    targetPromotionWindow: '2027 Q2',
    specialtyDirection: '跨境业务合规架构 · 业务 BP 标准化体系建设',
    capabilityGaps: [
      { dimension: '业务架构抽象', currentScore: 92, targetScore: 95, note: '海外首站流程模型成熟，可进一步沉淀为多部门通用模板' },
      { dimension: 'AI 技术方案拆解', currentScore: 76, targetScore: 86, note: '需加强多语种 RAG 与企微 Agent 边界联合设计能力' },
      { dimension: '多部门待补位扩面', currentScore: 80, targetScore: 90, note: '需形成法务风控、财务支持部等 7 个待补位部门可复制打法' },
    ],
    mentorName: '明安（架构双导师协同）',
    mentorRole: 'AI 知识库架构师 / 组内技术对标',
    mentoringCadence: '双周跨组架构对齐 + 月度 BP 扩面复盘',
    studyPlan: [
      { id: 'st-cz-1', title: '《长上下文推理模型在法务诉讼证据链比对中的评测简报》', sourceCategory: 'Agent&skill', dueLabel: '12-10', done: true },
      { id: 'st-cz-2', title: '“峰哥”多语种文档增量同步方案与权限隔离架构研读', sourceCategory: '工程资产', dueLabel: '12-15', done: false },
      { id: 'st-cz-3', title: '财务支持与大客户部 BP 快速诊断标准化方法拆解', sourceCategory: '方法论', dueLabel: '12-22', done: false },
    ],
    practicalPlan: [
      { id: 'pr-cz-1', title: '协同基定完成海外首站 28 项涉敏字段合规会签', projectId: 'proj-bp-overseas', acceptanceCriteria: '合规校验 100% 通过并上线试运行', dueLabel: '12-18', done: false },
      { id: 'pr-cz-2', title: '制定法务风控 + 合规部待补位矿坑临时承接规范', projectId: 'proj-bp-overseas', acceptanceCriteria: '输出标准调研清单并完成首轮访谈', dueLabel: '12-28', done: false },
    ],
    achievements: [
      { id: 'ac-cz-1', title: '《海外拓展跨境业务流程与合规检查清单》', type: '知识沉淀', impactMetric: '已支撑海外首站试运行零合规事故', dateLabel: '12-02', projectId: 'proj-bp-overseas' },
      { id: 'ac-cz-2', title: '《FDE 业务 BP 组跨部门需求访谈实战手册》', type: '知识沉淀', impactMetric: '成为学习库 6F 核心新人教材', dateLabel: '11-28', projectId: 'proj-bp-overseas' },
    ],
    evaluations: [
      { id: 'ev-cz-1', dateLabel: '2026-11-30', evaluator: 'FDE 团队负责人', stageLabel: '11月阶段评估', rating: '超出预期', comment: '海外拓展部多时区口径对齐稳健，余量充足且主动协助待补位部门摸底。', selfReflection: '下阶段计划将海外合规方法论复制到法务与大客户待补位矿坑。' },
    ],
    crystalRecords: [
      { id: 'cry-cz-1', date: '2026-12-06', crystals: 2, title: '海外拓展跨境业务流程与合规检查清单', layerId: 'norms', layerLabel: '1F 制度规范', sourceType: '知识入库', projectId: 'proj-bp-overseas', note: '覆盖 28 项涉敏字段出境校验边界' },
      { id: 'cry-cz-2', date: '2026-12-03', crystals: 1, title: '多时区 BP 交接 SLA 基线对齐复盘', layerId: 'templates', layerLabel: '2F 方案模板', sourceType: '日报沉淀', projectId: 'proj-bp-overseas' },
      { id: 'cry-cz-3', date: '2026-11-28', crystals: 2, title: 'FDE 业务 BP 组跨部门需求访谈实战手册', layerId: 'training', layerLabel: '6F 培训材料', sourceType: '项目复盘', projectId: 'proj-bp-overseas' },
    ],
  },
  {
    memberId: 'fde-chuke',
    initialProfile: {
      joinedDate: '2024-03',
      background: '企业级产研项目管理与数据中台架构经验，擅长高并发多线程沟通与主数据治理。',
      entryStrengths: ['产研数三端统筹', '主数据口径治理', '高复杂度项目抗压'],
      initialModeSummary: '入职即独立承担产研/技术/数据三部联合 BP，是团队高复杂度组织协同主力。',
    },
    currentRank: 'FDE-L3 · 高级业务 BP',
    targetRank: 'FDE-L4 · 首席 FDE 专家',
    targetPromotionWindow: '2027 Q1',
    specialtyDirection: '产研数三端融合治理 · 复杂组织阻塞拆解与负荷调度',
    capabilityGaps: [
      { dimension: '跨部门主数据治理', currentScore: 91, targetScore: 95, note: '三部协同口径即将统一，需沉淀自动化核验防回退机制' },
      { dimension: '任务拆解与分流delegation', currentScore: 68, targetScore: 86, note: '当前负荷达 115%，需强化将脚本清洗/压测动作及时分流给机动资源' },
      { dimension: '团队赋能与模板复制', currentScore: 84, targetScore: 92, note: '将三部联调 SOP 提炼为可跨部门推广的 2F 标准模板' },
    ],
    mentorName: '明安 / 团队负责人',
    mentorRole: '技术底座协同 & 负荷治理督导',
    mentoringCadence: '每周五负荷熔断复盘（联动蜂四）',
    studyPlan: [
      { id: 'st-ck-1', title: '蜂四负荷调度模型与超载任务拆分标准实践', sourceCategory: '方法论', dueLabel: '12-08', done: true },
      { id: 'st-ck-2', title: '数据管理部主数据自动化血缘校验脚本工具集研读', sourceCategory: '工程资产', dueLabel: '12-14', done: false },
    ],
    practicalPlan: [
      { id: 'pr-ck-1', title: '锁定产研数 14 个核心主数据字段映射表并分流压测任务', projectId: 'proj-bp-rnd', acceptanceCriteria: '三端看板口径 100% 对齐，自身负荷降至 ≤ 95%', dueLabel: '12-12', done: false },
      { id: 'pr-ck-2', title: '指导 L2 成员完成自动化看板回归验收', projectId: 'proj-bp-rnd', acceptanceCriteria: '看板指标零偏差上线', dueLabel: '12-19', done: false },
    ],
    achievements: [
      { id: 'ac-ck-1', title: '《产研数三端需求协同与主数据口径规范 SOP》', type: '知识沉淀', impactMetric: '日访问 108 次高频技术参考基准', dateLabel: '12-02', projectId: 'proj-bp-rnd' },
      { id: 'ac-ck-2', title: '《FDE 现场驻场与数据安全合规红线 v2.4》', type: '知识沉淀', impactMetric: '全组 7 人强制遵循的 1F 规范', dateLabel: '12-01', projectId: 'proj-bp-rnd' },
    ],
    evaluations: [
      { id: 'ev-ck-1', dateLabel: '2026-11-30', evaluator: 'FDE 团队负责人', stageLabel: '11月阶段评估', rating: '符合预期', comment: '主数据攻坚推进坚决，但需避免长期亲自兜底脚本工作，学会通过调度释放高阶架构精力。', selfReflection: '本周已启动清洗校验 script 分派，目标把个人负荷压回健康区间。' },
    ],
    crystalRecords: [
      { id: 'cry-ck-1', date: '2026-12-06', crystals: 2, title: '产研数三端需求协同与主数据口径规范 SOP', layerId: 'tech-docs', layerLabel: '3F 技术资料', sourceType: '日报沉淀', projectId: 'proj-bp-rnd', note: '锁定 14 个核心主数据字段映射规则' },
      { id: 'cry-ck-2', date: '2026-12-02', crystals: 2, title: 'FDE 现场驻场与数据安全合规红线 v2.4', layerId: 'norms', layerLabel: '1F 制度规范', sourceType: '知识入库', projectId: 'proj-bp-rnd' },
      { id: 'cry-ck-3', date: '2026-11-26', crystals: 1, title: '跨部门超载工位调度分流复盘', layerId: 'blogs', layerLabel: '5F 工程博客', sourceType: '跨区协防', projectId: 'proj-bp-rnd' },
    ],
  },
  {
    memberId: 'fde-mingan',
    initialProfile: {
      joinedDate: '2023-11',
      background: 'NLP 与企业搜索工程出身，具备扎实的向量检索、RAG 评测及知识图谱底座经验。',
      entryStrengths: ['RAG 混合检索优化', '评测体系搭建', 'Agent 协议架构'],
      initialModeSummary: '团队核心 AI 技术底座担当，主导“峰哥”知识库并兼任中央知识巨塔总架构与骨干导师。',
    },
    currentRank: 'FDE-L3 · 高级 AI 架构师',
    targetRank: 'FDE-L4 · 首席 FDE 专家',
    targetPromotionWindow: '2027 Q1',
    specialtyDirection: '企业级 RAG 知识底座 · 多蜂 Agent 协同编排与评测标准',
    capabilityGaps: [
      { dimension: '检索与重排算法工程', currentScore: 95, targetScore: 96, note: '已实现 91.4% 召回率，持续跟踪多语种切片与低幻觉约束' },
      { dimension: '多蜂 Agent 生态规划', currentScore: 86, targetScore: 94, note: '深化 MCP 工具安全沙盒与蜂一至蜂四状态联动编排' },
      { dimension: '导师带教覆盖率', currentScore: 85, targetScore: 92, note: '统筹立夫与新晋成员培养体系及知识库贡献度双周闭环' },
    ],
    mentorName: '团队技术委员会',
    mentorRole: '跨线技术顾问对齐',
    mentoringCadence: '双周 RAG 评测回归会 + 导师带教月度同步',
    studyPlan: [
      { id: 'st-ma-1', title: '《MCP 与企业级 Agent 工具安全沙盒协议追踪》深入落地拆解', sourceCategory: 'Agent&skill', dueLabel: '12-10', done: true },
      { id: 'st-ma-2', title: '跨矿区知识晶石自动分类与低存量层主动触发机制设计', sourceCategory: '方法论', dueLabel: '12-20', done: false },
    ],
    practicalPlan: [
      { id: 'pr-ma-1', title: '“峰哥”接入海外拓展部多语种文档增量管道', projectId: 'proj-ai-fengge', acceptanceCriteria: '跨部门问答准确率 > 92%', dueLabel: '12-20', done: false },
      { id: 'pr-ma-2', title: '指导立夫完成企微网关压测与 M3 转正答辩材料打磨', projectId: 'proj-ai-wecom', acceptanceCriteria: '立夫按期高质量通过转正评审', dueLabel: '12-26', done: false },
    ],
    achievements: [
      { id: 'ac-ma-1', title: 'fde-fengge-rag-engine 核心检索服务 & 420+ 自动化评测套件', type: '工程资产', impactMetric: '召回率从 78% 提升至 91.4%', dateLabel: '12-02', projectId: 'proj-ai-fengge' },
      { id: 'ac-ma-2', title: '《“峰哥”RAG 混合检索与切片调优实战案例》', type: '知识沉淀', impactMetric: '团队最高访问频次 RAG 实战案例', dateLabel: '12-02', projectId: 'proj-ai-fengge' },
    ],
    evaluations: [
      { id: 'ev-ma-1', dateLabel: '2026-11-30', evaluator: 'FDE 团队负责人', stageLabel: '11月阶段评估', rating: '超出预期', comment: '成功将企微日常运维交接给立夫后专注知识库精度攻坚，既拔高了架构上限又带动了新人成长。', selfReflection: '继续推进蜂二与业务文档入库标准联动，减少重复问答耗散。' },
    ],
    crystalRecords: [
      { id: 'cry-ma-1', date: '2026-12-06', crystals: 3, title: '“峰哥”RAG 混合检索与切片调优实战案例', layerId: 'cases', layerLabel: '4F 项目案例', sourceType: '项目复盘', projectId: 'proj-ai-fengge', note: '召回率跃升至 91.4%' },
      { id: 'cry-ma-2', date: '2026-12-04', crystals: 2, title: 'MCP 与企业级 Agent 工具安全沙盒协议追踪', layerId: 'ai-trends', layerLabel: '10F AI 行业动态', sourceType: '知识入库', projectId: 'proj-ai-fengge' },
      { id: 'cry-ma-3', date: '2026-12-01', crystals: 2, title: 'fde-fengge-rag-engine 420+ 基准评测套件', layerId: 'repos', layerLabel: '9F 代码仓', sourceType: '知识入库', projectId: 'proj-ai-fengge' },
    ],
  },
  {
    memberId: 'fde-jiding',
    initialProfile: {
      joinedDate: '2024-06',
      background: '多模态文档 OCR 与法务文本理解工程背景，擅长长文档结构化抽取与推理链校验。',
      entryStrengths: ['多模态 OCR 抽取', '长上下文推理', '复杂卷宗证据链校验'],
      initialModeSummary: '专注于端到端诉讼矿区，从文档解析切入逐步打通法务审批全链路自动化。',
    },
    currentRank: 'FDE-L2 · 独立交付工程师',
    targetRank: 'FDE-L3 · 高级 AI 架构师',
    targetPromotionWindow: '2027 Q2',
    specialtyDirection: '多模态文档智能 · 垂直领域推理 Skill 与证据链校验',
    capabilityGaps: [
      { dimension: '长文档多跳推理精度', currentScore: 86, targetScore: 92, note: '需攻克跨页引文与缺失材料自动定位准确率' },
      { dimension: '跨组业务合规协同', currentScore: 72, targetScore: 84, note: '联合存中推进涉外诉讼合规审查，补足业务 BP 视角' },
      { dimension: 'Skill 组件化复用', currentScore: 78, targetScore: 88, note: '将证据链时间轴 Skill 抽象至通用文档比对场景' },
    ],
    mentorName: '明安',
    mentorRole: 'AI 架构与推理精度导师',
    mentoringCadence: '每周三文档抽取 Case Review',
    studyPlan: [
      { id: 'st-jd-1', title: '《复杂诉讼证据链时间轴推理 Skill 模板》版本化重构指南', sourceCategory: 'Agent&skill', dueLabel: '12-12', done: true },
      { id: 'st-jd-2', title: '《FDE 现场驻场与数据安全合规红线 v2.4》涉外条款精读', sourceCategory: '业务', dueLabel: '12-16', done: false },
    ],
    practicalPlan: [
      { id: 'pr-jd-1', title: '端到端诉讼缺失材料自动定位与法务复核端到端验收', projectId: 'proj-ai-lawsuit', acceptanceCriteria: '证据链时间轴对齐准确率 ≥ 93%', dueLabel: '12-18', done: false },
      { id: 'pr-jd-2', title: '联合存中完成涉外诉讼脱敏字段合规边界确认', projectId: 'proj-bp-overseas', acceptanceCriteria: '输出双方会签确认表', dueLabel: '12-12', done: false },
    ],
    achievements: [
      { id: 'ac-jd-1', title: '《诉讼文书证据链抽取 Prompt 与校验规范》', type: '工程资产', impactMetric: '已支撑 120+ 卷宗结构化抽取上线', dateLabel: '12-02', projectId: 'proj-ai-lawsuit' },
      { id: 'ac-jd-2', title: '《复杂诉讼证据链时间轴推理 Skill 模板》', type: '知识沉淀', impactMetric: '7F 高频 Skill 层核心模板', dateLabel: '12-01', projectId: 'proj-ai-lawsuit' },
    ],
    evaluations: [
      { id: 'ev-jd-1', dateLabel: '2026-11-30', evaluator: '明安', stageLabel: '11月导师评估', rating: '符合预期', comment: 'OCR 与长上下文抽取稳定性明显提升，下一步重点增强涉外合规及跨组主动协同。', selfReflection: '本周余量 4h，计划抽时间协助海外组完成合规核对并重构通用比对 Skill。' },
    ],
    crystalRecords: [
      { id: 'cry-jd-1', date: '2026-12-05', crystals: 2, title: '复杂诉讼证据链时间轴推理 Skill 模板', layerId: 'skills', layerLabel: '7F 技能与工具', sourceType: '知识入库', projectId: 'proj-ai-lawsuit' },
      { id: 'cry-jd-2', date: '2026-12-02', crystals: 1, title: '诉讼文书证据链抽取 Prompt 与校验规范', layerId: 'tech-docs', layerLabel: '3F 技术资料', sourceType: '日报沉淀', projectId: 'proj-ai-lawsuit' },
    ],
  },
  {
    memberId: 'fde-moke',
    initialProfile: {
      joinedDate: '2024-04',
      background: '分布式工作流与交付状态机系统工程背景，具备极强的端到端链路把控力。',
      entryStrengths: ['复杂状态机建模', 'SLA 监控告警总线', '交付阻塞现场攻坚'],
      initialModeSummary: '端到端交付矿区主责人，连接业务交付团队与企微告警触达的核心枢纽。',
    },
    currentRank: 'FDE-L2 · 独立交付工程师',
    targetRank: 'FDE-L3 · 高级 AI 架构师',
    targetPromotionWindow: '2027 Q1',
    specialtyDirection: '端到端交付编排引擎 · 事件总线与 SLA 风险闭环',
    capabilityGaps: [
      { dimension: '异常状态机与总线架构', currentScore: 88, targetScore: 93, note: '6 类卡点建模清晰，需加速与企微推送卡片的自动联动' },
      { dimension: '高峰负荷管控与协同', currentScore: 70, targetScore: 85, note: '当前负荷 108% 且临近 3 天 SLA，需及时借助立夫/田横分流联调压力' },
      { dimension: '可观测指标体系', currentScore: 80, targetScore: 88, note: '补齐交付卡点拦截率的长期量化回溯图表' },
    ],
    mentorName: '楚客',
    mentorRole: '端到端交付治理导师',
    mentoringCadence: '每周交付卡点清零专题会',
    studyPlan: [
      { id: 'st-mk-1', title: '《如何用企微交互卡片打通 FDE 交付最后一公里》', sourceCategory: '方法论', dueLabel: '12-07', done: true },
      { id: 'st-mk-2', title: '事件总线幂等重放与异常降级设计模式', sourceCategory: '工程资产', dueLabel: '12-18', done: false },
    ],
    practicalPlan: [
      { id: 'pr-mk-1', title: '联合立夫完成交付异常企微交互告警卡片沙盒与生产上线', projectId: 'proj-ai-delivery', acceptanceCriteria: '卡点自动识别率 ≥ 95%，SLA 超时率 < 5%', dueLabel: '12-15', done: false },
      { id: 'pr-mk-2', title: '主导 6 类交付高危卡点复盘并固化状态机模板', projectId: 'proj-ai-delivery', acceptanceCriteria: '交付 SLA 看板客户签收归档', dueLabel: '12-20', done: false },
    ],
    achievements: [
      { id: 'ac-mk-1', title: 'fde-e2e-delivery-orchestrator 交付卡点编排引擎', type: '工程资产', impactMetric: '串联三大端到端业务 SLA 告警总线', dateLabel: '12-02', projectId: 'proj-ai-delivery' },
      { id: 'ac-mk-2', title: '《端到端交付里程碑卡点状态机设计复盘》', type: '知识沉淀', impactMetric: '4F 案例库标杆交付案例', dateLabel: '12-02', projectId: 'proj-ai-delivery' },
    ],
    evaluations: [
      { id: 'ev-mk-1', dateLabel: '2026-11-30', evaluator: '楚客', stageLabel: '11月导师评估', rating: '符合预期', comment: '交付状态机底层骨架扎实，当前面临联调高峰超载，建议果断将卡片前端测试拆分给立夫协作。', selfReflection: '已和立夫对齐告警 Schema，预计本周内释放 6h 压力。' },
    ],
    crystalRecords: [
      { id: 'cry-mk-1', date: '2026-12-05', crystals: 2, title: '端到端交付里程碑卡点状态机设计复盘', layerId: 'cases', layerLabel: '4F 项目案例', sourceType: '项目复盘', projectId: 'proj-ai-delivery' },
      { id: 'cry-mk-2', date: '2026-12-01', crystals: 2, title: 'fde-e2e-delivery-orchestrator 告警总线服务', layerId: 'repos', layerLabel: '9F 代码仓', sourceType: '知识入库', projectId: 'proj-ai-delivery' },
    ],
  },
  {
    memberId: 'fde-tianheng',
    initialProfile: {
      joinedDate: '2025-07',
      background: '移动互联网业务全栈与现场实施背景，擅长一线终端体验打磨与用户培训落地。',
      entryStrengths: ['移动端交互交付', '工单分诊闭环', '一线团队现场赋能'],
      initialModeSummary: '端到端报修主责工程师，善于快速将 AI 分诊落地为一线运维高频使用的生产力工具。',
    },
    currentRank: 'FDE-L2 · 独立交付工程师',
    targetRank: 'FDE-L3 · 高级业务 BP / AI 工程师',
    targetPromotionWindow: '2027 Q3',
    specialtyDirection: '现场智能工单分诊 · 一线移动端交付与用户采纳提升',
    capabilityGaps: [
      { dimension: '现场落地与灰度培训', currentScore: 90, targetScore: 94, note: '一线采纳率高，继续沉淀可复制培训课件' },
      { dimension: '跨系统库存与 ERP 集成', currentScore: 78, targetScore: 88, note: '强化高并发备件锁库一致性与降级演练' },
      { dimension: '自动化 Agent 规则抽离', currentScore: 72, targetScore: 84, note: '将报修分诊规则提炼为通用工单路由 Skill' },
    ],
    mentorName: '存中',
    mentorRole: '业务落地与 BP 转型导师',
    mentoringCadence: '双周一线客户反馈复盘会',
    studyPlan: [
      { id: 'st-th-1', title: '《业务 BP 跨部门需求调研与架构设计模板》实操研读', sourceCategory: '业务', dueLabel: '12-10', done: true },
      { id: 'st-th-2', title: '《团队日报四要素结构化抽取 Skill》与工单分诊对比分析', sourceCategory: 'Agent&skill', dueLabel: '12-18', done: false },
    ],
    practicalPlan: [
      { id: 'pr-th-1', title: '完成 3 个区域运维团队灰度培训与误派兜底降级策略上线', projectId: 'proj-ai-repair', acceptanceCriteria: '自动分诊准确率 ≥ 89%，误派降级零阻塞', dueLabel: '12-14', done: false },
      { id: 'pr-th-2', title: '以机动支持角色协助承接 1 个待补位部门前期调研', projectId: 'proj-ai-repair', acceptanceCriteria: '输出 1 份摸底简报并保持自身负荷 ≤ 90%', dueLabel: '12-26', done: false },
    ],
    achievements: [
      { id: 'ac-th-1', title: '《一线运维端到端报修移动端灰度培训课件》', type: '知识沉淀', impactMetric: '覆盖 3 个区域 180+ 一线运维人员', dateLabel: '12-02', projectId: 'proj-ai-repair' },
      { id: 'ac-th-2', title: '《从人工派单到 89% 自动分诊：端到端报修演进手记》', type: '知识沉淀', impactMetric: '自动分诊比例由 0% 跃升至 89%', dateLabel: '11-30', projectId: 'proj-ai-repair' },
    ],
    evaluations: [
      { id: 'ev-th-1', dateLabel: '2026-11-30', evaluator: '存中', stageLabel: '11月阶段评估', rating: '超出预期', comment: '报修矿区月度目标达 82% 领先全组，培训沉淀扎实且具备余量支援其他矿区。', selfReflection: '计划在稳住报修运维的基础上补齐复杂 ERP 事务和通用 BP 调研能力。' },
    ],
    crystalRecords: [
      { id: 'cry-th-1', date: '2026-12-05', crystals: 2, title: '一线运维端到端报修移动端灰度培训课件', layerId: 'training', layerLabel: '6F 培训材料', sourceType: '知识入库', projectId: 'proj-ai-repair' },
      { id: 'cry-th-2', date: '2026-11-30', crystals: 1, title: '从人工派单到 89% 自动分诊：端到端报修演进手记', layerId: 'blogs', layerLabel: '5F 工程博客', sourceType: '日报沉淀', projectId: 'proj-ai-repair' },
    ],
  },
  {
    memberId: 'fde-lifu',
    initialProfile: {
      joinedDate: '2025-10',
      background: '后端网关与企微开放平台开发背景，工程手脚麻利、响应快，目前处于试用期关键实战阶段。',
      entryStrengths: ['企微网关高并发开发', '本地沙盒工具构建', '日报自动抽取联调'],
      initialModeSummary: '新晋骨干成员，从明安手中成功接棒企微网关日常运维，正向独立承担多线消息触达演进。',
    },
    currentRank: 'FDE-L1 · 见习交付工程师（试用期 M2）',
    targetRank: 'FDE-L2 · 独立交付工程师（转正目标）',
    targetPromotionWindow: '2026-12-28 (转正答辩)',
    specialtyDirection: '企微主动触达网关 · 交互式事件卡片与 Agent 协同通道',
    capabilityGaps: [
      { dimension: '高并发回调稳定性与防抖', currentScore: 80, targetScore: 90, note: '需通过 200 并发卡片回调零丢包压测验证' },
      { dimension: '跨项目协同闭环能力', currentScore: 70, targetScore: 84, note: '主动对接墨轲/楚客，承接交付与产研异常推送需求' },
      { dimension: '技术方案结构化沉淀', currentScore: 75, targetScore: 85, note: '试用期 M3 前完成企微交互卡片通用 Skill 沉淀' },
    ],
    mentorName: '明安',
    mentorRole: '试用期直属导师（AI 项目组）',
    mentoringCadence: '每周二、五 1-on-1 代码与交付进展对焦',
    studyPlan: [
      { id: 'st-lf-1', title: '《FDE 知识库文档入库标准清单》与 9F 网关仓规范', sourceCategory: '学习库', dueLabel: '11-28', done: true },
      { id: 'st-lf-2', title: '《AI 企微助手主动推送卡片本地沙盒调试器》全链路用例精研', sourceCategory: '工程资产', dueLabel: '12-08', done: true },
      { id: 'st-lf-3', title: '《团队日报四要素结构化抽取 Skill》优化迭代专题', sourceCategory: 'Agent&skill', dueLabel: '12-18', done: false },
    ],
    practicalPlan: [
      { id: 'pr-lf-1', title: '主导 AI 企微助手 200 并发回调压测并联合墨轲上线交付告警卡片', projectId: 'proj-ai-wecom', acceptanceCriteria: '200 并发零丢包 + 交付卡点推送闭环上线', dueLabel: '12-12', done: false },
      { id: 'pr-lf-2', title: '沉淀企微交互卡片通用 Skill 至 7F 并完成 M3 转正答辩', projectId: 'proj-ai-wecom', acceptanceCriteria: 'Skill 通过明安验收 + 转正答辩全票通过', dueLabel: '12-26', done: false },
    ],
    achievements: [
      { id: 'ac-lf-1', title: '《AI 企微助手主动推送卡片本地沙盒调试器》', type: '工程资产', impactMetric: '全组卡片联调效率提升 3 倍', dateLabel: '12-02', projectId: 'proj-ai-wecom' },
      { id: 'ac-lf-2', title: '《如何用企微交互卡片打通 FDE 交付最后一公里》', type: '知识沉淀', impactMetric: '入库 5F 工程方法论并获多团队点赞', dateLabel: '12-01', projectId: 'proj-ai-wecom' },
    ],
    evaluations: [
      { id: 'ev-lf-1', dateLabel: '2026-11-28', evaluator: '明安', stageLabel: '试用期 M1 评审', rating: '超出预期', comment: '接手企微网关后迅速搭建本地沙盒工具，不仅稳住了全员日报抽取，还反向提效了全组联调速度。', selfReflection: 'M2 阶段重点与墨轲打通交付告警闭环，同时利用机动余量主动补位团队高峰卡点。' },
    ],
    crystalRecords: [
      { id: 'cry-lf-1', date: '2026-12-06', crystals: 2, title: 'AI 企微助手主动推送卡片本地沙盒调试器', layerId: 'tools', layerLabel: '8F 工具集', sourceType: '知识入库', projectId: 'proj-ai-wecom' },
      { id: 'cry-lf-2', date: '2026-12-03', crystals: 1, title: '如何用企微交互卡片打通 FDE 交付最后一公里', layerId: 'blogs', layerLabel: '5F 工程博客', sourceType: '日报沉淀', projectId: 'proj-ai-wecom' },
      { id: 'cry-lf-3', date: '2026-11-27', crystals: 1, title: '企微网关回调幂等与防抖跨区协防排障记录', layerId: 'tech-docs', layerLabel: '3F 技术资料', sourceType: '跨区协防', projectId: 'proj-ai-wecom' },
    ],
  },
];
